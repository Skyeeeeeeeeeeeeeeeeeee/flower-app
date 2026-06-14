const BASE = '/api';

function getToken() {
  return localStorage.getItem('token') ?? '';
}

function authHeaders() {
  return { Authorization: `Bearer ${getToken()}` };
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? 'Request failed');
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// Auth
export function login(username: string, password: string) {
  return request<{ token: string; role: string; permissions: string[] }>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

// Lots
export interface Lot {
  id: number;
  title: string;
  description: string | null;
  price: number;
  category: string;
  images: string[];
  inStock: boolean;
  createdAt: string;
}

export function getLots() {
  return request<Lot[]>('/lots/all', { headers: authHeaders() });
}

export function getLot(id: number) {
  return request<Lot>(`/lots/${id}`);
}

export function createLot(data: FormData) {
  return request<Lot>('/lots', { method: 'POST', headers: authHeaders(), body: data });
}

export function updateLot(id: number, data: FormData) {
  return request<Lot>(`/lots/${id}`, { method: 'PUT', headers: authHeaders(), body: data });
}

export function deleteLot(id: number) {
  return request<void>(`/lots/${id}`, { method: 'DELETE', headers: authHeaders() });
}

// Orders
export interface OrderItem {
  id: number;
  quantity: number;
  price: number;
  lot: Lot;
}

export interface Order {
  id: number;
  name: string;
  phone: string;
  address: string | null;
  comment: string | null;
  status: string;
  total: number;
  promoCode: string | null;
  discount: number;
  courierId: number | null;
  floristId: number | null;
  courierName: string | null;
  floristName: string | null;
  paymentStatus: string | null;
  paymentMethod: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string | null;
  items: OrderItem[];
}

export interface InventoryItem {
  id: number;
  name: string;
  unit: string;
  quantity: number;
  minQuantity: number;
  cost: number | null;
  avgPerDay: number;
  daysLeft: number | null;
  createdAt: string;
  movements: InventoryMovement[];
}

export interface InventoryMovement {
  id: number;
  itemId: number;
  type: string;
  quantity: number;
  reason: string | null;
  orderId: number | null;
  adminId: number | null;
  adminName: string | null;
  createdAt: string;
}

export function getOrders() {
  return request<Order[]>('/orders', { headers: authHeaders() });
}

export function createAdminOrder(data: {
  name: string; phone: string; address?: string; comment?: string;
  items: { lotId: number; quantity: number }[];
  promoCode?: string; status?: string; customerId?: number;
}) {
  return request<Order>('/admin/orders', {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updateOrder(id: number, data: {
  status?: string; courierId?: number | null; floristId?: number | null;
  paymentStatus?: string; paymentMethod?: string | null; tags?: string[];
}) {
  return request<Order>(`/orders/${id}/status`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updateOrderStatus(id: number, status: string) {
  return updateOrder(id, { status });
}

// Inventory
export function getInventory() {
  return request<InventoryItem[]>('/admin/inventory', { headers: authHeaders() });
}
export function createInventoryItem(data: { name: string; unit: string; quantity: number; minQuantity: number; cost?: number }) {
  return request<InventoryItem>('/admin/inventory', { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}
export function updateInventoryItem(id: number, data: { name?: string; unit?: string; minQuantity?: number; cost?: number }) {
  return request<InventoryItem>(`/admin/inventory/${id}`, { method: 'PATCH', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}
export function deleteInventoryItem(id: number) {
  return request<void>(`/admin/inventory/${id}`, { method: 'DELETE', headers: authHeaders() });
}
export function addInventoryMovement(id: number, data: { type: string; quantity: number; reason?: string }) {
  return request<InventoryItem>(`/admin/inventory/${id}/movement`, { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}

// Reports
export function getFinancialReport(period: 'week' | 'month' = 'week', count = 12) {
  return request<any>(`/admin/reports/financial?period=${period}&count=${count}`, { headers: authHeaders() });
}

// Customers
export interface Customer {
  id: number;
  name: string;
  email: string | null;
  telegramUsername: string | null;
  phone: string | null;
  blocked: boolean;
  loyaltyStatus: string | null;
  isResident: boolean;
  residentOverride: string | null;
  autoResident: boolean;
  adminNotes: string | null;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  lastOrderStatus: string | null;
}

export function getCustomers(search?: string) {
  const q = search ? `?search=${encodeURIComponent(search)}` : '';
  return request<Customer[]>(`/admin/customers${q}`, { headers: authHeaders() });
}

export function getCustomerOrders(id: number) {
  return request<Order[]>(`/admin/customers/${id}/orders`, { headers: authHeaders() });
}

// Staff
export interface StaffMember {
  id: number;
  username: string;
  role: string;
  permissions: string[];
  active: boolean;
}

// Promo codes
export interface PromoCode {
  id: number; code: string; type: string; discount: number;
  active: boolean; maxUses: number | null; usedCount: number;
  expiresAt: string | null; createdAt: string;
}
export function getPromos() {
  return request<PromoCode[]>('/promo', { headers: authHeaders() });
}
export function createPromo(data: { code: string; type: string; discount: number; maxUses?: number; expiresAt?: string }) {
  return request<PromoCode>('/promo', { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}
export function togglePromo(id: number, active: boolean) {
  return request<PromoCode>(`/promo/${id}`, { method: 'PATCH', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ active }) });
}
export function deletePromo(id: number) {
  return request<void>(`/promo/${id}`, { method: 'DELETE', headers: authHeaders() });
}

// Stats
export function getStats() {
  return request<any>('/admin/stats', { headers: authHeaders() });
}

// Logs
export function getLogs(page = 1, username?: string, action?: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (username) params.set('username', username);
  if (action)   params.set('action', action);
  return request<any>(`/admin/logs?${params}`, { headers: authHeaders() });
}

export function getStaff() {
  return request<StaffMember[]>('/admin/staff', { headers: authHeaders() });
}

export function createStaff(username: string, password: string, permissions: string[]) {
  return request<StaffMember>('/admin/staff', {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, permissions }),
  });
}

export function updateStaff(id: number, data: { active?: boolean; permissions?: string[] }) {
  return request<StaffMember>(`/admin/staff/${id}`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function deleteStaff(id: number) {
  return request<void>(`/admin/staff/${id}`, { method: 'DELETE', headers: authHeaders() });
}

export function updateCustomer(id: number, data: { blocked?: boolean; loyaltyStatus?: string | null; residentOverride?: string | null; adminNotes?: string }) {
  return request<Customer>(`/admin/customers/${id}`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
