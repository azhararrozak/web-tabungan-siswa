"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Class {
  id: string;
  name: string;
}

interface UploadResult {
  success: number;
  failed: number;
  errors?: string[];
}

export function UploadStudentsCard({ classes }: { classes: Class[] }) {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const router = useRouter();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      // Validate file type - accept CSV and Excel
      const validTypes = [
        "text/csv",
        "application/csv",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ];
      const isValidType =
        validTypes.includes(selectedFile.type) ||
        selectedFile.name.match(/\.(csv|xlsx|xls)$/i);

      if (!isValidType) {
        toast.error("File harus berformat .csv, .xlsx, atau .xls");
        return;
      }
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedClass) {
      toast.error("Pilih kelas terlebih dahulu");
      return;
    }

    if (!file) {
      toast.error("Pilih file Excel terlebih dahulu");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("classId", selectedClass);

      const res = await fetch("/api/students/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal upload siswa");
      }

      setResult(data);

      if (data.success > 0) {
        toast.success(`${data.success} siswa berhasil ditambahkan!`);
        router.refresh();

        // Reset form
        setFile(null);
        setSelectedClass("");
        const fileInput = document.getElementById(
          "file-upload",
        ) as HTMLInputElement;
        if (fileInput) fileInput.value = "";
      }

      if (data.failed > 0) {
        toast.warning(`${data.failed} siswa gagal ditambahkan`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload File Excel</CardTitle>
        <CardDescription>
          Pilih kelas dan upload file Excel berisi data siswa
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="class">Pilih Kelas</Label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger>
                <SelectValue placeholder="Pilih kelas tujuan" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="file-upload">File Excel</Label>
            <div className="flex items-center gap-4">
              <label
                htmlFor="file-upload"
                className="flex items-center gap-2 px-4 py-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-md cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span className="text-sm">
                  {file ? file.name : "Pilih File"}
                </span>
              </label>
              <input
                id="file-upload"
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {file && (
              <p className="text-xs text-muted-foreground">
                Ukuran: {(file.size / 1024).toFixed(2)} KB
              </p>
            )}
          </div>
        </div>

        {result && (
          <Alert variant={result.failed > 0 ? "destructive" : "default"}>
            {result.failed > 0 ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <AlertDescription>
              <div className="space-y-2">
                <p className="font-semibold">Hasil Upload:</p>
                <ul className="text-sm space-y-1">
                  <li>✓ Berhasil: {result.success} siswa</li>
                  {result.failed > 0 && <li>✗ Gagal: {result.failed} siswa</li>}
                </ul>
                {result.errors && result.errors.length > 0 && (
                  <div className="mt-2">
                    <p className="text-sm font-medium">Error:</p>
                    <ul className="text-xs space-y-1 mt-1">
                      {result.errors.slice(0, 5).map((error, idx) => (
                        <li key={idx} className="text-muted-foreground">
                          • {error}
                        </li>
                      ))}
                      {result.errors.length > 5 && (
                        <li className="text-muted-foreground">
                          ... dan {result.errors.length - 5} error lainnya
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDescription>
          </Alert>
        )}

        <Button
          onClick={handleUpload}
          disabled={loading || !file || !selectedClass}
          className="w-full"
        >
          {loading ? (
            <>Mengupload...</>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Upload Siswa
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
