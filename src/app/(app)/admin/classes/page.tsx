import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GraduationCap } from "lucide-react";
import { CreateClassDialog } from "@/components/savings/create-class-dialog";
import { AssignTeacherDialog } from "@/components/savings/assign-teacher-dialog";
import { db } from "@/db";

export const metadata = {
  title: "Manajemen Kelas | Admin",
};

export default async function AdminClassesPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session == null) return redirect("/login");

  // Only admin can access
  if (session.user.role !== "admin") {
    return redirect("/dashboard");
  }

  // Fetch classes directly from database
  const classes = await db.query.classGroup.findMany({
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

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Kelas</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Kelola kelas dan assignment wali kelas
          </p>
        </div>
        <CreateClassDialog />
      </div>

      {classes.length === 0 ? (
        <div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center animate-in fade-in-50">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
            <GraduationCap className="h-6 w-6 text-zinc-600 dark:text-zinc-400" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">Belum ada kelas</h3>
          <p className="mb-4 mt-2 text-sm text-zinc-500 max-w-sm mx-auto">
            Silakan buat kelas baru untuk memulai
          </p>
          <CreateClassDialog />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Daftar Kelas</CardTitle>
            <CardDescription>
              Total {classes.length} kelas terdaftar
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                      <GraduationCap className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{cls.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {cls.teacher ? (
                          <>
                            <span className="font-medium">
                              {cls.teacher.name}
                            </span>
                            <span className="text-xs ml-2">
                              ({cls.teacher.email})
                            </span>
                          </>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-500">
                            Belum ada wali kelas
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <AssignTeacherDialog
                    classId={cls.id}
                    className={cls.name}
                    currentTeacherId={cls.teacherId}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
