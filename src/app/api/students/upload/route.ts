import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { student, classGroup } from "@/db/schema";
import { eq } from "drizzle-orm";

// Parse CSV files with robust handling
interface StudentRow {
  name: string;
  nis: string | null;
  gender: string | null;
}

async function parseExcelFile(file: File): Promise<StudentRow[]> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Try UTF-8 first, fallback to latin1 if needed
    let text: string;
    try {
      text = buffer.toString("utf-8");
      // Check for invalid UTF-8 sequences
      if (text.includes("�")) {
        text = buffer.toString("latin1");
      }
    } catch {
      text = buffer.toString("latin1");
    }

    // Remove BOM if present
    text = text.replace(/^\uFEFF/, "");

    // Split into lines and filter empty lines
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length < 2) {
      throw new Error(
        "File is empty or only contains header. Please add student data.",
      );
    }

    // Detect delimiter (comma or semicolon or tab)
    const firstLine = lines[0];
    let delimiter = ",";
    if (firstLine.includes(";") && !firstLine.includes(",")) {
      delimiter = ";";
    } else if (firstLine.includes("\t") && !firstLine.includes(",")) {
      delimiter = "\t";
    }

    console.log("Detected delimiter:", delimiter);
    console.log("First line (header):", firstLine);
    console.log("Total lines:", lines.length);

    // Skip header (first line) and parse data
    const dataLines = lines.slice(1);
    const parsedData: StudentRow[] = [];

    for (let i = 0; i < dataLines.length; i++) {
      const line = dataLines[i];

      // Skip empty lines
      if (!line.trim()) continue;

      // Split by delimiter and clean up
      const parts = line.split(delimiter).map((p) => {
        // Remove quotes and trim
        return p
          .trim()
          .replace(/^["']|["']$/g, "")
          .trim();
      });

      // Log for debugging
      if (i < 3) {
        console.log(`Row ${i + 2} parts:`, parts);
      }

      parsedData.push({
        name: parts[0] || "",
        nis: parts[1] || null,
        gender: parts[2] || null,
      });
    }

    if (parsedData.length === 0) {
      throw new Error(
        "No valid student data found. Please check your CSV format.",
      );
    }

    console.log("Parsed data count:", parsedData.length);
    return parsedData;
  } catch (error) {
    console.error("Parse error:", error);
    if (error instanceof Error && error.message.includes("File is empty")) {
      throw error;
    }
    if (error instanceof Error && error.message.includes("No valid student")) {
      throw error;
    }
    throw new Error(
      `Failed to parse CSV file: ${error instanceof Error ? error.message : "Unknown error"}. Please ensure the file is in CSV format with columns: Nama, NIS, Jenis Kelamin`,
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const classId = formData.get("classId") as string;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!classId) {
      return NextResponse.json({ error: "Class ID required" }, { status: 400 });
    }

    // Verify user has access to this class
    const classData = await db.query.classGroup.findFirst({
      where: eq(classGroup.id, classId),
    });

    if (!classData) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // Check authorization
    if (
      session.user.role !== "admin" &&
      classData.teacherId !== session.user.id
    ) {
      return NextResponse.json(
        { error: "You don't have access to this class" },
        { status: 403 },
      );
    }

    // Parse the Excel/CSV file
    let students: StudentRow[];
    try {
      students = await parseExcelFile(file);
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Failed to parse file",
          success: 0,
          failed: 0,
        },
        { status: 400 },
      );
    }

    if (students.length === 0) {
      return NextResponse.json(
        { error: "No valid student data found in file", success: 0, failed: 0 },
        { status: 400 },
      );
    }

    // Process students
    let successCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < students.length; i++) {
      const studentData = students[i];

      try {
        // Validate required fields
        if (!studentData.name || studentData.name.trim() === "") {
          errors.push(`Row ${i + 2}: Name is required`);
          failedCount++;
          continue;
        }

        // Validate gender if provided
        if (
          studentData.gender &&
          !["L", "P"].includes(studentData.gender.toUpperCase())
        ) {
          errors.push(`Row ${i + 2}: Gender must be L or P`);
          failedCount++;
          continue;
        }

        // Insert student
        await db.insert(student).values({
          id: crypto.randomUUID(),
          name: studentData.name.trim(),
          nis: studentData.nis?.trim() || null,
          gender: studentData.gender?.toUpperCase() || null,
          classId: classId,
        });

        successCount++;
      } catch (error) {
        console.error(`Error inserting student row ${i + 2}:`, error);
        errors.push(
          `Row ${i + 2}: ${error instanceof Error ? error.message : "Failed to insert"}`,
        );
        failedCount++;
      }
    }

    return NextResponse.json({
      success: successCount,
      failed: failedCount,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Error uploading students:", error);
    return NextResponse.json(
      { error: "Internal server error", success: 0, failed: 0 },
      { status: 500 },
    );
  }
}
