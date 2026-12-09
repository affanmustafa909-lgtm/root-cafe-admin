export type Role = 'OWNER' | 'MANAGER' | 'STAFF';
export type OrderStatus =
  | 'RECEIVED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'COMPLETED'
  | 'DECLINED';
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  features: { reporting: boolean; [key: string]: boolean };
}
export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  customizations?: { name: string; option: string; price?: number }[];
}
export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  customer?: { id?: string; name: string; phone?: string; email?: string };
  pickupTime?: string;
  items: OrderItem[];
  subtotal?: number;
  tax?: number;
  total: number;
  paymentStatus?: string;
  paymentMethod?: string;
  notes?: string | null;
  /** Customer note from the app (preferred). */
  customerNotes?: string | null;
  /** Staff decline reason. */
  declineReason?: string | null;
  createdAt: string;
}
export interface Category {
  id: string;
  name: string;
  description?: string;
  sortOrder?: number;
  active?: boolean;
}
export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  categoryId?: string;
  category?: Category;
  imageUrl?: string;
  imageUrlHot?: string | null;
  imageUrlCold?: string | null;
  soldOut?: boolean;
  active?: boolean;
  isTopSale?: boolean;
  /** Stamps earned per unit when this product’s order is completed. */
  stampsAwarded?: number;
  discountPercent?: number | null;
  compareAtPrice?: number | null;
  createdAt?: string;
}
export interface Customization {
  id: string;
  name: string;
  options: { id?: string; name: string; price: number }[];
  required?: boolean;
  active?: boolean;
}
export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  ordersCount?: number;
  totalSpent?: number;
  createdAt?: string;
}
