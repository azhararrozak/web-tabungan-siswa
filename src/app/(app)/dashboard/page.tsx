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
import { GraduationCap } from "lucide-react";
import { CreateClassDialog } from "@/components/savings/create-class-dialog";

export const metadata = {
  title: "Dashboard Tabungan Siswa",
};

async function getClasses() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = await fetch(`${baseUrl}/api/classes`, {
    cache: "no-store",
  });

  if (!res.ok) {
    return { classes: [] };
  }

  return res.json();
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const { classes } = await getClasses();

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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {classes.map(
            (cls: {
              id: string;
              name: string;
              teacher?: { name: string; id: string };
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
      )}
    </div>
  );
}
