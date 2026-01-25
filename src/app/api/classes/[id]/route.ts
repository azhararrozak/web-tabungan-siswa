import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { classGroup } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const classData = await db.query.classGroup.findFirst({
      where: eq(classGroup.id, id),
      with: {
        teacher: {
          columns: {
            id: true,
            name: true,
            email: true,
          },
        },
        students: {
          orderBy: (students, { asc }) => [asc(students.name)],
          with: {
            transactions: {
              orderBy: (transactions, { desc }) => [desc(transactions.date)],
            },
          },
        },
      },
    });

    if (!classData) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // Check authorization - teacher can only see their own class
    if (
      session.user.role !== "admin" &&
      classData.teacherId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Calculate balance for each student
    const studentsWithBalance = classData.students.map((student) => {
      const balance = student.transactions.reduce((acc, t) => {
        return t.type === "deposit" ? acc + t.amount : acc - t.amount;
      }, 0);

      return {
        ...student,
        balance,
      };
    });

    return NextResponse.json({
      class: {
        ...classData,
        students: studentsWithBalance,
      },
    });
  } catch (error) {
    console.error("Error fetching class:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { teacherId } = body;

    // Update class with new teacher
    const updatedClass = await db
      .update(classGroup)
      .set({
        teacherId: teacherId || null,
        updatedAt: new Date(),
      })
      .where(eq(classGroup.id, id))
      .returning();

    if (updatedClass.length === 0) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // Revalidate pages to show updated teacher assignment
    revalidatePath("/admin/classes");
    revalidatePath("/dashboard");

    return NextResponse.json({ class: updatedClass[0] });
  } catch (error) {
    console.error("Error updating class:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
