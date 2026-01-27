import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { classGroup, student } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import * as XLSX from "xlsx";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");

    // Get students based on role and optional class filter
    let studentsData;
    if (session.user.role === "admin") {
      if (classId) {
        // Filter by specific class
        studentsData = await db
          .select({
            id: student.id,
            name: student.name,
            nis: student.nis,
            gender: student.gender,
            className: classGroup.name,
          })
          .from(student)
          .leftJoin(classGroup, eq(student.classId, classGroup.id))
          .where(eq(student.classId, classId))
          .orderBy(student.name);
      } else {
        // All students
        studentsData = await db
          .select({
            id: student.id,
            name: student.name,
            nis: student.nis,
            gender: student.gender,
            className: classGroup.name,
          })
          .from(student)
          .leftJoin(classGroup, eq(student.classId, classGroup.id))
          .orderBy(sql`${classGroup.name} ASC, ${student.name} ASC`);
      }
    } else {
      // Teacher sees only their class students
      const teacherClasses = await db.query.classGroup.findMany({
        where: eq(classGroup.teacherId, session.user.id),
      });

      if (teacherClasses.length === 0) {
        // Return empty Excel file
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet([["Tidak ada data siswa"]]);
        XLSX.utils.book_append_sheet(wb, ws, "Rekap Tabungan");
        const excelBuffer = XLSX.write(wb, {
          type: "buffer",
          bookType: "xlsx",
        });

        return new NextResponse(excelBuffer, {
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="rekap-tabungan-kosong.xlsx"`,
          },
        });
      }

      const classIds = teacherClasses.map((c) => c.id);

      if (classId && classIds.includes(classId)) {
        // Filter by specific class if accessible
        studentsData = await db
          .select({
            id: student.id,
            name: student.name,
            nis: student.nis,
            gender: student.gender,
            className: classGroup.name,
          })
          .from(student)
          .leftJoin(classGroup, eq(student.classId, classGroup.id))
          .where(eq(student.classId, classId))
          .orderBy(student.name);
      } else {
        studentsData = await db
          .select({
            id: student.id,
            name: student.name,
            nis: student.nis,
            gender: student.gender,
            className: classGroup.name,
          })
          .from(student)
          .leftJoin(classGroup, eq(student.classId, classGroup.id))
          .where(sql`${student.classId} IN ${classIds}`)
          .orderBy(sql`${classGroup.name} ASC, ${student.name} ASC`);
      }
    }

    // Get transaction summary for each student
    const studentsWithBalance = await Promise.all(
      studentsData.map(async (s) => {
        const transactions = await db.query.transaction.findMany({
          where: (transaction, { eq }) => eq(transaction.studentId, s.id),
        });

        const totalDeposit = transactions
          .filter((t) => t.type === "deposit")
          .reduce((acc, t) => acc + t.amount, 0);

        const totalWithdraw = transactions
          .filter((t) => t.type === "withdraw")
          .reduce((acc, t) => acc + t.amount, 0);

        const balance = totalDeposit - totalWithdraw;

        return {
          name: s.name,
          nis: s.nis || "-",
          className: s.className || "-",
          gender:
            s.gender === "L"
              ? "Laki-laki"
              : s.gender === "P"
                ? "Perempuan"
                : "-",
          totalDeposit,
          totalWithdraw,
          balance,
          transactionCount: transactions.length,
        };
      }),
    );

    // Create Excel workbook
    const wb = XLSX.utils.book_new();

    // Prepare data for Excel
    const excelData = [
      // Header row
      [
        "No",
        "Nama Siswa",
        "NIS",
        "Kelas",
        "Jenis Kelamin",
        "Total Setor (Rp)",
        "Total Tarik (Rp)",
        "Saldo (Rp)",
        "Jumlah Transaksi",
      ],
      // Data rows
      ...studentsWithBalance.map((s, index) => [
        index + 1,
        s.name,
        s.nis,
        s.className,
        s.gender,
        s.totalDeposit,
        s.totalWithdraw,
        s.balance,
        s.transactionCount,
      ]),
      // Empty row
      [],
      // Summary row
      [
        "",
        "",
        "",
        "",
        "TOTAL",
        studentsWithBalance.reduce((acc, s) => acc + s.totalDeposit, 0),
        studentsWithBalance.reduce((acc, s) => acc + s.totalWithdraw, 0),
        studentsWithBalance.reduce((acc, s) => acc + s.balance, 0),
        studentsWithBalance.reduce((acc, s) => acc + s.transactionCount, 0),
      ],
    ];

    const ws = XLSX.utils.aoa_to_sheet(excelData);

    // Set column widths
    ws["!cols"] = [
      { wch: 5 }, // No
      { wch: 25 }, // Nama
      { wch: 12 }, // NIS
      { wch: 10 }, // Kelas
      { wch: 15 }, // Gender
      { wch: 18 }, // Total Setor
      { wch: 18 }, // Total Tarik
      { wch: 18 }, // Saldo
      { wch: 18 }, // Jumlah Transaksi
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Rekap Tabungan");

    // Generate Excel file
    const excelBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Generate filename
    const today = new Date().toISOString().split("T")[0];
    const className = classId
      ? studentsData[0]?.className?.replace(/\s+/g, "-") || "kelas"
      : "semua-kelas";
    const filename = `rekap-tabungan-${className}-${today}.xlsx`;

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error exporting recap:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
