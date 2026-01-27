import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { transaction, student } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get("studentId");

    if (!studentId) {
      return NextResponse.json(
        { error: "studentId is required" },
        { status: 400 },
      );
    }

    // Check if student exists and user has permission
    const studentData = await db.query.student.findFirst({
      where: (students, { eq }) => eq(students.id, studentId),
      with: {
        class: true,
      },
    });

    if (!studentData) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    if (
      session.user.role !== "admin" &&
      studentData.class.teacherId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Fetch transactions
    const transactions = await db.query.transaction.findMany({
      where: (transactions, { eq }) => eq(transactions.studentId, studentId),
      orderBy: (transactions, { desc }) => [desc(transactions.date)],
    });

    return NextResponse.json({ transactions });
  } catch (error) {
    console.error("Error fetching transactions:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { studentId, amount, type, description } = body;

    if (!studentId || !amount || !type) {
      return NextResponse.json(
        { error: "studentId, amount, and type are required" },
        { status: 400 },
      );
    }

    if (type !== "deposit" && type !== "withdraw") {
      return NextResponse.json(
        { error: "type must be 'deposit' or 'withdraw'" },
        { status: 400 },
      );
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: "amount must be positive" },
        { status: 400 },
      );
    }

    // Check if student exists and user has permission
    const studentData = await db.query.student.findFirst({
      where: (students, { eq }) => eq(students.id, studentId),
      with: {
        class: true,
      },
    });

    if (!studentData) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    if (
      session.user.role !== "admin" &&
      studentData.class.teacherId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // For withdrawal, check if student has sufficient balance
    if (type === "withdraw") {
      // Get all transactions for this student to calculate current balance
      const transactions = await db.query.transaction.findMany({
        where: (transactions, { eq }) => eq(transactions.studentId, studentId),
      });

      const currentBalance = transactions.reduce((acc, t) => {
        return t.type === "deposit" ? acc + t.amount : acc - t.amount;
      }, 0);

      if (amount > currentBalance) {
        return NextResponse.json(
          {
            error: `Saldo tidak mencukupi. Saldo saat ini: Rp ${currentBalance.toLocaleString("id-ID")}`,
          },
          { status: 400 },
        );
      }
    }

    const newTransaction = await db
      .insert(transaction)
      .values({
        id: crypto.randomUUID(),
        studentId,
        amount,
        type,
        description: description || null,
      })
      .returning();

    return NextResponse.json(
      { transaction: newTransaction[0] },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating transaction:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
