import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { classGroup, student } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, GraduationCap } from "lucide-react";
import { AddTransactionDialog } from "@/components/savings/add-transaction-dialog";
import { StudentTransactionsDialog } from "@/components/savings/student-transactions-dialog";

export const metadata = {
  title: "Daftar Siswa | Dashboard",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getMyStudents(userId: string, userRole: string) {
  try {
    if (userRole === "admin") {
      // Admin sees all students
      const students = await db
        .select({
          id: student.id,
          name: student.name,
          nis: student.nis,
          gender: student.gender,
          classId: student.classId,
          className: classGroup.name,
          createdAt: student.createdAt,
        })
        .from(student)
        .leftJoin(classGroup, eq(student.classId, classGroup.id))
        .orderBy(sql`${classGroup.name} ASC, ${student.name} ASC`);

      return students;
    } else {
      // Teacher sees only their class students
      const teacherClasses = await db.query.classGroup.findMany({
        where: eq(classGroup.teacherId, userId),
      });

      if (teacherClasses.length === 0) {
        return [];
      }

      const classIds = teacherClasses.map((c) => c.id);

      const students = await db
        .select({
          id: student.id,
          name: student.name,
          nis: student.nis,
          gender: student.gender,
          classId: student.classId,
          className: classGroup.name,
          createdAt: student.createdAt,
        })
        .from(student)
        .leftJoin(classGroup, eq(student.classId, classGroup.id))
        .where(sql`${student.classId} IN ${classIds}`)
        .orderBy(sql`${classGroup.name} ASC, ${student.name} ASC`);

      return students;
    }
  } catch (error) {
    console.error("Error fetching students:", error);
    return [];
  }
}

async function getStudentBalance(studentId: string) {
  try {
    const transactions = await db.query.transaction.findMany({
      where: (transaction, { eq }) => eq(transaction.studentId, studentId),
    });

    const balance = transactions.reduce((acc, t) => {
      return t.type === "deposit" ? acc + t.amount : acc - t.amount;
    }, 0);

    return balance;
  } catch (error) {
    console.error("Error calculating balance:", error);
    return 0;
  }
}

export default async function MyStudentsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const students = await getMyStudents(
    session.user.id,
    session.user.role || "user",
  );

  // Get balances for all students
  const studentsWithBalance = await Promise.all(
    students.map(async (s) => ({
      ...s,
      balance: await getStudentBalance(s.id),
    })),
  );

  // Group by class
  const groupedStudents = studentsWithBalance.reduce(
    (acc, student) => {
      const className = student.className || "Tanpa Kelas";
      if (!acc[className]) {
        acc[className] = [];
      }
      acc[className].push(student);
      return acc;
    },
    {} as Record<string, typeof studentsWithBalance>,
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Daftar Siswa</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Semua siswa di kelas yang Anda kelola
        </p>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Siswa</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{students.length}</div>
            <p className="text-xs text-muted-foreground">
              Terdaftar di kelas Anda
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Kelas</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Object.keys(groupedStudents).length}
            </div>
            <p className="text-xs text-muted-foreground">Kelas yang dikelola</p>
          </CardContent>
        </Card>
      </div>

      {/* Students by Class */}
      {students.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <Users className="h-6 w-6 text-zinc-600 dark:text-zinc-400" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">Belum ada siswa</h3>
            <p className="mt-2 text-sm text-zinc-500 max-w-sm text-center">
              Anda belum memiliki siswa di kelas yang Anda kelola
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedStudents).map(([className, classStudents]) => (
            <Card key={className}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5" />
                  Kelas {className}
                </CardTitle>
                <CardDescription>{classStudents.length} siswa</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-3 font-medium">Nama</th>
                        <th className="text-left p-3 font-medium">NIS</th>
                        <th className="text-left p-3 font-medium">
                          Jenis Kelamin
                        </th>
                        <th className="text-right p-3 font-medium">
                          Saldo Tabungan
                        </th>
                        <th className="text-right p-3 font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classStudents.map((s) => (
                        <tr
                          key={s.id}
                          className="border-b last:border-0 hover:bg-muted/50"
                        >
                          <td className="p-3 font-medium">{s.name}</td>
                          <td className="p-3">
                            {s.nis || (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="p-3">
                            {s.gender === "L" ? (
                              <Badge variant="secondary">Laki-laki</Badge>
                            ) : s.gender === "P" ? (
                              <Badge variant="outline">Perempuan</Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="p-3 text-right font-semibold">
                            Rp {s.balance.toLocaleString("id-ID")}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <StudentTransactionsDialog
                                studentId={s.id}
                                studentName={s.name}
                              />
                              <AddTransactionDialog
                                studentId={s.id}
                                studentName={s.name}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
