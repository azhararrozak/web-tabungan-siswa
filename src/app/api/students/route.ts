import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { student, classGroup } from "@/db/schema";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, nis, classId, gender } = body;

    if (!name || !classId) {
      return NextResponse.json(
        { error: "Name and classId are required" },
        { status: 400 },
      );
    }

    // Check if user has permission to add student to this class
    const classData = await db.query.classGroup.findFirst({
      where: (classes, { eq }) => eq(classes.id, classId),
    });

    if (!classData) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    if (
      session.user.role !== "admin" &&
      classData.teacherId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const newStudent = await db
      .insert(student)
      .values({
        id: crypto.randomUUID(),
        name,
        nis: nis || null,
        classId,
        gender: gender || null,
      })
      .returning();

    return NextResponse.json({ student: newStudent[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating student:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
