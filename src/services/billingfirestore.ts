
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  serverTimestamp
} from "firebase/firestore";

import { auth, db } from "../firebase";

import type {
  Customer,
  Invoice,
  InvoiceItem,
  Payment,
  PaymentMethod
} from "../types/billing";

// Collection names
const CUSTOMERS = "customers";
const INVOICES = "invoices";
const PAYMENTS = "payments";

// Get the currently authenticated and verified user
function getCurrentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in to continue.");
  }

  if (!user.emailVerified) {
    throw new Error("Please verify your email before using billing.");
  }

  return user;
}

// Round currency values to two decimal places
function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// Add a customer
export async function addCustomer(
  data: Omit<Customer, "id" | "ownerId" | "createdAt">
): Promise<Customer> {
  const user = getCurrentUser();

  if (!data.name.trim()) {
    throw new Error("Customer name is required.");
  }

  const customerData = {
    ...data,
    ownerId: user.uid,
    name: data.name.trim(),
    createdAt: new Date().toISOString(),
    createdAtServer: serverTimestamp()
  };

  const result = await addDoc(
    collection(db, CUSTOMERS),
    customerData
  );

  return {
    ...data,
    id: result.id,
    ownerId: user.uid,
    createdAt: customerData.createdAt
  };
}

// Get all customers belonging to the current user
export async function getCustomers(): Promise<Customer[]> {
  const user = getCurrentUser();

  const customerQuery = query(
    collection(db, CUSTOMERS),
    where("ownerId", "==", user.uid)
  );

  const snapshot = await getDocs(customerQuery);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  } as Customer));
}

// Create an invoice
export async function createInvoice(
  data: {
    customerId: string;
    items: InvoiceItem[];
    discount: number;
    gstRate: number;
  }
): Promise<Invoice> {
  const user = getCurrentUser();

  if (!data.items.length) {
    throw new Error("Add at least one product to the invoice.");
  }

  if (
    !Number.isFinite(data.discount) ||
    data.discount < 0 ||
    !Number.isFinite(data.gstRate) ||
    data.gstRate < 0 ||
    data.gstRate > 100
  ) {
    throw new Error("Invalid discount or GST rate.");
  }

  const items = data.items.map((item) => {
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0 ||
      !Number.isFinite(item.unitPrice) ||
      item.unitPrice < 0
    ) {
      throw new Error("Invalid product quantity or price.");
    }

    return {
      ...item,
      total: money(item.quantity * item.unitPrice)
    };
  });

  const subtotal = money(
    items.reduce((sum, item) => sum + item.total, 0)
  );

  if (data.discount > subtotal) {
    throw new Error("Discount cannot exceed the subtotal.");
  }

  const taxableAmount = money(subtotal - data.discount);

  const gstAmount = money(
    taxableAmount * data.gstRate / 100
  );

  const total = money(taxableAmount + gstAmount);

  if (total <= 0) {
    throw new Error("Invoice total must be greater than zero.");
  }

  const customerRef = doc(db, CUSTOMERS, data.customerId);
  const invoiceRef = doc(collection(db, INVOICES));

  const invoiceNumber =
    `INV-${Date.now()}`;

  const invoiceDate = new Date().toISOString();

  const invoice: Invoice = {
    id: invoiceRef.id,
    ownerId: user.uid,
    invoiceNumber,
    customerId: data.customerId,
    customerName: "",
    items,
    subtotal,
    discount: data.discount,
    gstRate: data.gstRate,
    gstAmount,
    total,
    paidAmount: 0,
    balance: total,
    paymentStatus: "Unpaid",
    invoiceDate,
    createdAt: invoiceDate
  };

  await runTransaction(db, async (transaction) => {
    const customerSnapshot = await transaction.get(customerRef);

    if (!customerSnapshot.exists()) {
      throw new Error("Customer not found.");
    }

    if (customerSnapshot.data().ownerId !== user.uid) {
      throw new Error("You cannot access this customer.");
    }

    invoice.customerName = customerSnapshot.data().name;

    transaction.set(invoiceRef, {
      ...invoice,
      createdAtServer: serverTimestamp()
    });
  });

  return invoice;
}

// Get invoices belonging to the current user
export async function getInvoices(): Promise<Invoice[]> {
  const user = getCurrentUser();

  const invoiceQuery = query(
    collection(db, INVOICES),
    where("ownerId", "==", user.uid)
  );

  const snapshot = await getDocs(invoiceQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data()
    } as Invoice))
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
}

// Record a manual payment
export async function recordPayment(
  invoiceId: string,
  amount: number,
  method: PaymentMethod,
  note = ""
): Promise<Payment> {
  const user = getCurrentUser();

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  if (
    !["Cash", "UPI", "Bank Transfer"].includes(method)
  ) {
    throw new Error("Invalid payment method.");
  }

  const invoiceRef = doc(db, INVOICES, invoiceId);
  const paymentRef = doc(collection(db, PAYMENTS));

  const paymentDate = new Date().toISOString();

  let result!: Payment;

  await runTransaction(db, async (transaction) => {
    const invoiceSnapshot = await transaction.get(invoiceRef);

    if (!invoiceSnapshot.exists()) {
      throw new Error("Invoice not found.");
    }

    const invoice = invoiceSnapshot.data();

    if (invoice.ownerId !== user.uid) {
      throw new Error("You cannot access this invoice.");
    }

    const currentBalance = money(
      invoice.total - invoice.paidAmount
    );

    if (amount > currentBalance) {
      throw new Error(
        `Payment exceeds outstanding balance of ₹${currentBalance}.`
      );
    }

    const paidAmount = money(invoice.paidAmount + amount);
    const balance = money(invoice.total - paidAmount);

    const paymentStatus =
      balance === 0
        ? "Paid"
        : "Partially Paid";

    result = {
      id: paymentRef.id,
      ownerId: user.uid,
      invoiceId,
      amount: money(amount),
      method,
      paymentDate,
      note,
      createdAt: paymentDate
    };

    transaction.set(paymentRef, {
      ...result,
      createdAtServer: serverTimestamp()
    });

    transaction.update(invoiceRef, {
      paidAmount,
      balance,
      paymentStatus,
      updatedAt: paymentDate
    });
  });

  return result;
}

// Get payment history for the current user
export async function getPayments(): Promise<Payment[]> {
  const user = getCurrentUser();

  const paymentQuery = query(
    collection(db, PAYMENTS),
    where("ownerId", "==", user.uid)
  );

  const snapshot = await getDocs(paymentQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data()
    } as Payment))
    .sort(
      (a, b) =>
        new Date(b.paymentDate).getTime() -
        new Date(a.paymentDate).getTime()
    );
}
