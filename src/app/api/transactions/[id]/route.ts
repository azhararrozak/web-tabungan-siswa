import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { transaction } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get transaction with student and class info
    const transactionData = await db.query.transaction.findFirst({
      where: (transactions, { eq }) => eq(transactions.id, id),
      with: {
        student: {
          with: {
            class: true,
          },
        },
      },
    });

    if (!transactionData) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 },
      );
    }

    // Check permission
    if (
      session.user.role !== "admin" &&
      transactionData.student.class.teacherId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Delete transaction
    await db.delete(transaction).where(eq(transaction.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting transaction:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
