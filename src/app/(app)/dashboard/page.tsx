import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GraduationCap, Users, TrendingUp } from "lucide-react";
import { CreateClassDialog } from "@/components/savings/create-class-dialog";
import { db } from "@/db";
import { classGroup, student } from "@/db/schema";
import { eq, sql, desc } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Dashboard Tabungan Siswa",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getClasses(userId: string, userRole: string) {
  try {
    let classes;
    if (userRole === "admin") {
      // Admin sees all classes
      classes = await db.query.classGroup.findMany({
        with: {
          teacher: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: (classes, { asc }) => [asc(classes.name)],
      });
    } else {
      // Any user sees classes where they are assigned as teacher
      classes = await db.query.classGroup.findMany({
        where: eq(classGroup.teacherId, userId),
        with: {
          teacher: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: (classes, { asc }) => [asc(classes.name)],
      });
    }
    return classes;
  } catch (error) {
    console.error("Error fetching classes:", error);
    return [];
  }
}

async function getStudentStats(userId: string, userRole: string) {
  try {
    // Get total students based on user role
    let totalStudents = 0;
    let recentStudents: {
      id: string;
      name: string;
      nis: string | null;
      gender: string | null;
      className: string | null;
      createdAt: Date;
    }[] = [];

    if (userRole === "admin") {
      // Admin sees all students
      const studentsData = await db
        .select({
          id: student.id,
          name: student.name,
          nis: student.nis,
          gender: student.gender,
          className: classGroup.name,
          createdAt: student.createdAt,
        })
        .from(student)
        .leftJoin(classGroup, eq(student.classId, classGroup.id))
        .orderBy(desc(student.createdAt))
        .limit(10);

      totalStudents = await db
        .select({ count: sql<number>`count(*)` })
        .from(student)
        .then((res) => Number(res[0]?.count || 0));

      recentStudents = studentsData;
    } else {
      // Teacher sees only their class students
      const teacherClasses = await db.query.classGroup.findMany({
        where: eq(classGroup.teacherId, userId),
      });

      if (teacherClasses.length > 0) {
        const classIds = teacherClasses.map((c) => c.id);

        const studentsData = await db
          .select({
            id: student.id,
            name: student.name,
            nis: student.nis,
            gender: student.gender,
            className: classGroup.name,
            createdAt: student.createdAt,
          })
          .from(student)
          .leftJoin(classGroup, eq(student.classId, classGroup.id))
          .where(sql`${student.classId} IN ${classIds}`)
          .orderBy(desc(student.createdAt))
          .limit(10);

        totalStudents = await db
          .select({ count: sql<number>`count(*)` })
          .from(student)
          .where(sql`${student.classId} IN ${classIds}`)
          .then((res) => Number(res[0]?.count || 0));

        recentStudents = studentsData;
      }
    }

    return { totalStudents, recentStudents };
  } catch (error) {
    console.error("Error fetching student stats:", error);
    return { totalStudents: 0, recentStudents: [] };
  }
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const classes = await getClasses(
    session.user.id,
    session.user.role || "user",
  );
  const { totalStudents, recentStudents } = await getStudentStats(
    session.user.id,
    session.user.role || "user",
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            Dashboard Tabungan Siswa
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {session.user.role === "admin"
              ? "Kelola seluruh kelas dan tabungan siswa"
              : "Kelola tabungan siswa di kelas Anda"}
          </p>
        </div>
        {session.user.role === "admin" && <CreateClassDialog />}
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Kelas</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{classes.length}</div>
            <p className="text-xs text-muted-foreground">
              {session.user.role === "admin"
                ? "Seluruh kelas"
                : "Kelas yang Anda kelola"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Siswa</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStudents}</div>
            <p className="text-xs text-muted-foreground">Siswa terdaftar</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Siswa Terbaru</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{recentStudents.length}</div>
            <p className="text-xs text-muted-foreground">
              10 siswa terakhir ditambahkan
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Students Table */}
      {recentStudents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Siswa Terbaru</CardTitle>
            <CardDescription>
              Daftar siswa yang baru saja ditambahkan
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 font-medium">Nama</th>
                    <th className="text-left p-2 font-medium">NIS</th>
                    <th className="text-left p-2 font-medium">Jenis Kelamin</th>
                    <th className="text-left p-2 font-medium">Kelas</th>
                    <th className="text-left p-2 font-medium">Ditambahkan</th>
                  </tr>
                </thead>
                <tbody>
                  {recentStudents.map((s) => (
                    <tr
                      key={s.id}
                      className="border-b last:border-0 hover:bg-muted/50"
                    >
                      <td className="p-2">{s.name}</td>
                      <td className="p-2">
                        {s.nis || (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-2">
                        {s.gender === "L" ? (
                          <Badge variant="secondary">Laki-laki</Badge>
                        ) : s.gender === "P" ? (
                          <Badge variant="outline">Perempuan</Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-2">{s.className}</td>
                      <td className="p-2 text-sm text-muted-foreground">
                        {new Date(s.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Classes Grid */}
      {classes.length === 0 ? (
        <div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center animate-in fade-in-50">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
            <GraduationCap className="h-6 w-6 text-zinc-600 dark:text-zinc-400" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">Belum ada kelas</h3>
          <p className="mb-4 mt-2 text-sm text-zinc-500 max-w-sm mx-auto">
            {session.user.role === "admin"
              ? "Silakan buat kelas baru untuk memulai mengelola tabungan siswa."
              : "Anda belum ditugaskan ke kelas manapun. Hubungi admin untuk ditambahkan."}
          </p>
          {session.user.role === "admin" && <CreateClassDialog />}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Daftar Kelas</CardTitle>
            <CardDescription>
              Klik pada kelas untuk melihat detail siswa dan tabungan
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {classes.map(
                (cls: {
                  id: string;
                  name: string;
                  teacher?: { name: string; id: string } | null;
                  teacherId?: string | null;
                }) => (
                  <Link key={cls.id} href={`/dashboard/class/${cls.id}`}>
                    <Card className="h-full transition-all hover:border-zinc-400 dark:hover:border-zinc-600 hover:shadow-md">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <GraduationCap className="h-5 w-5" />
                          {cls.name}
                        </CardTitle>
                        <CardDescription>
                          Wali Kelas: {cls.teacher?.name || "Belum ditentukan"}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground">
                          Klik untuk melihat detail siswa dan tabungan
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ),
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
