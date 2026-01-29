"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface StudentData {
  id: string;
  name: string;
  nis: string | null;
  gender: string | null;
  className: string | null;
  balance: number;
  totalDeposit: number;
  totalWithdraw: number;
  transactionCount: number;
}

interface ClassOption {
  id: string;
  name: string;
}

export default function RekapPage() {
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("all");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch classes
      const classRes = await fetch("/api/classes");
      const classData = await classRes.json();
      setClasses(classData.classes || []);

      // Fetch recap data
      const rekapRes = await fetch("/api/rekap");
      const rekapData = await rekapRes.json();
      setStudents(rekapData.students || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Gagal memuat data rekap");
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const queryParam =
        selectedClass !== "all" ? `?classId=${selectedClass}` : "";
      const res = await fetch(`/api/rekap/export${queryParam}`);

      if (!res.ok) {
        throw new Error("Gagal export data");
      }

      // Get filename from response header or use default
      const contentDisposition = res.headers.get("content-disposition");
      const filename = contentDisposition
        ? contentDisposition.split("filename=")[1].replace(/"/g, "")
        : `rekap-tabungan-${new Date().toISOString().split("T")[0]}.xlsx`;

      // Download file
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Rekap data berhasil diunduh!");
    } catch (error) {
      console.error("Error exporting data:", error);
      toast.error("Gagal mengunduh rekap data");
    } finally {
      setExporting(false);
    }
  };

  const filteredStudents =
    selectedClass === "all"
      ? students
      : students.filter((s) => {
          const classData = classes.find((c) => c.id === selectedClass);
          return s.className === classData?.name;
        });

  const totalBalance = filteredStudents.reduce((acc, s) => acc + s.balance, 0);
  const totalDeposit = filteredStudents.reduce(
    (acc, s) => acc + s.totalDeposit,
    0,
  );
  const totalWithdraw = filteredStudents.reduce(
    (acc, s) => acc + s.totalWithdraw,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            Rekap Data Tabungan
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Download laporan tabungan siswa dalam format Excel
          </p>
        </div>
        <Button onClick={handleExport} disabled={exporting || loading}>
          {exporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Mengunduh...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              Download Excel
            </>
          )}
        </Button>
      </div>

      {/* Filter */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filter Data</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1 max-w-xs">
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kelas</SelectItem>
                  {classes.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-muted-foreground">
              {filteredStudents.length} siswa
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Saldo</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              Rp {totalBalance.toLocaleString("id-ID")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Setor</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              Rp {totalDeposit.toLocaleString("id-ID")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Tarik</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              Rp {totalWithdraw.toLocaleString("id-ID")}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Data Tabungan Siswa</CardTitle>
              <CardDescription>
                Ringkasan saldo dan transaksi setiap siswa
              </CardDescription>
            </div>
            <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
              <p className="mt-4 text-sm text-muted-foreground">
                Memuat data...
              </p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Tidak ada data siswa</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-medium">No</th>
                    <th className="text-left p-3 font-medium">Nama</th>
                    <th className="text-left p-3 font-medium">NIS</th>
                    <th className="text-left p-3 font-medium">Kelas</th>
                    <th className="text-left p-3 font-medium">Gender</th>
                    <th className="text-right p-3 font-medium">Total Setor</th>
                    <th className="text-right p-3 font-medium">Total Tarik</th>
                    <th className="text-right p-3 font-medium">Saldo</th>
                    <th className="text-center p-3 font-medium">
                      Jumlah Transaksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, index) => (
                    <tr
                      key={student.id}
                      className="border-b last:border-0 hover:bg-muted/50"
                    >
                      <td className="p-3">{index + 1}</td>
                      <td className="p-3 font-medium">{student.name}</td>
                      <td className="p-3">
                        {student.nis || (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-3">
                        {student.className || (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-3">
                        {student.gender === "L" ? (
                          <Badge variant="secondary">L</Badge>
                        ) : student.gender === "P" ? (
                          <Badge variant="outline">P</Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-3 text-right text-green-600">
                        Rp {student.totalDeposit.toLocaleString("id-ID")}
                      </td>
                      <td className="p-3 text-right text-red-600">
                        Rp {student.totalWithdraw.toLocaleString("id-ID")}
                      </td>
                      <td className="p-3 text-right font-semibold">
                        Rp {student.balance.toLocaleString("id-ID")}
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant="secondary">
                          {student.transactionCount}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
