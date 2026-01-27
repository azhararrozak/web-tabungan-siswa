import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { classGroup } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UploadStudentsCard } from "@/components/savings/upload-students-card";
import { GraduationCap, Upload } from "lucide-react";

export const metadata = {
  title: "Upload Siswa | Dashboard",
};

export default async function StudentsUploadPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session == null) return redirect("/login");

  // Get classes managed by this teacher
  const managedClasses = await db.query.classGroup.findMany({
    where: eq(classGroup.teacherId, session.user.id),
    orderBy: (classes, { asc }) => [asc(classes.name)],
  });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Upload Siswa</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Upload file Excel untuk menambahkan siswa secara bulk ke kelas Anda
        </p>
      </div>

      {managedClasses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <GraduationCap className="h-6 w-6 text-zinc-600 dark:text-zinc-400" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">Belum ada kelas</h3>
            <p className="mt-2 text-sm text-zinc-500 max-w-sm text-center">
              Anda belum ditugaskan sebagai wali kelas. Hubungi admin untuk
              ditugaskan ke kelas.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Instructions Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Panduan Upload Excel
              </CardTitle>
              <CardDescription>
                Ikuti format berikut untuk upload siswa
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold text-sm mb-2">Format Excel:</h4>
                <div className="rounded-lg border p-4 bg-muted/50">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">Nama</th>
                        <th className="text-left p-2">NIS</th>
                        <th className="text-left p-2">Jenis Kelamin</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="p-2">Ahmad Fauzi</td>
                        <td className="p-2">2024001</td>
                        <td className="p-2">L</td>
                      </tr>
                      <tr>
                        <td className="p-2">Siti Nurhaliza</td>
                        <td className="p-2">2024002</td>
                        <td className="p-2">P</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  • Kolom <strong>Nama</strong> wajib diisi
                </p>
                <p>
                  • Kolom <strong>NIS</strong> opsional (boleh kosong)
                </p>
                <p>
                  • Kolom <strong>Jenis Kelamin</strong> isi dengan L
                  (Laki-laki) atau P (Perempuan)
                </p>
                <p>• File harus dalam format CSV (.csv)</p>
                <p>• Baris pertama adalah header (Nama, NIS, Jenis Kelamin)</p>
              </div>
              <div className="pt-2">
                <a
                  href="/template-siswa.csv"
                  download="template-siswa.csv"
                  className="inline-flex items-center text-sm font-medium text-primary hover:underline"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Download Template CSV
                </a>
              </div>
            </CardContent>
          </Card>

          {/* Upload Form */}
          <UploadStudentsCard classes={managedClasses} />
        </>
      )}
    </div>
  );
}
