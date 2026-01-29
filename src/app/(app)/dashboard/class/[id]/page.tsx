import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { AddStudentDialog } from "@/components/savings/add-student-dialog";
import { AddTransactionDialog } from "@/components/savings/add-transaction-dialog";
import { AssignTeacherDialog } from "@/components/savings/assign-teacher-dialog";

interface Student {
  id: string;
  name: string;
  nis: string | null;
  balance: number;
  transactions?: unknown[];
}

async function getClassData(id: string) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = await fetch(`${baseUrl}/api/classes/${id}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    return null;
  }

  return res.json();
}

export default async function ClassDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const data = await getClassData(params.id);

  if (!data || !data.class) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">Kelas Tidak Ditemukan</h1>
        </div>
      </div>
    );
  }

  const classData = data.class;
  const totalBalance = classData.students.reduce(
    (acc: number, student: Student) => acc + student.balance,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{classData.name}</h1>
            <p className="text-sm text-muted-foreground">
              Wali Kelas: {classData.teacher?.name || "Belum ditentukan"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {session.user.role === "admin" && (
            <AssignTeacherDialog
              classId={params.id}
              className={classData.name}
              currentTeacherId={classData.teacherId}
            />
          )}
          <AddStudentDialog classId={params.id} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Siswa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {classData.students.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Tabungan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              Rp {totalBalance.toLocaleString("id-ID")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Rata-rata Saldo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              Rp{" "}
              {classData.students.length > 0
                ? Math.round(
                    totalBalance / classData.students.length,
                  ).toLocaleString("id-ID")
                : 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Students List */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Siswa</CardTitle>
        </CardHeader>
        <CardContent>
          {classData.students.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
                <Plus className="h-6 w-6 text-zinc-600 dark:text-zinc-400" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">Belum ada siswa</h3>
              <p className="mb-4 mt-2 text-sm text-zinc-500 max-w-sm mx-auto">
                Tambahkan siswa untuk mulai mengelola tabungan mereka
              </p>
              <AddStudentDialog classId={params.id} />
            </div>
          ) : (
            <div className="space-y-2">
              {classData.students.map((student: Student) => (
                <div
                  key={student.id}
                  className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{student.name}</h3>
                      {student.nis && (
                        <Badge variant="outline" className="text-xs">
                          NIS: {student.nis}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-1">
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Wallet className="h-3 w-3" />
                        Saldo: Rp {student.balance.toLocaleString("id-ID")}
                      </p>
                      {student.transactions && (
                        <p className="text-xs text-muted-foreground">
                          {student.transactions.length} transaksi
                        </p>
                      )}
                    </div>
                  </div>
                  <AddTransactionDialog
                    studentId={student.id}
                    studentName={student.name}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
