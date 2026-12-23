
export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer';

export type PaymentStatus =
  | 'Paid'
  | 'Partially Paid'
  | 'Unpaid';

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  createdAt: string;
}

export interface InvoiceItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  paidAmount: number;
  balance: number;
  paymentStatus: PaymentStatus;
  invoiceDate: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  ownerId: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  note: string;
  createdAt: string;
}
