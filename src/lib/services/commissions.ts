import api from '@/lib/api';
import { CommissionStatementDto } from '@/types/api';

export async function getMyCommissionStatement(month: number, year: number): Promise<CommissionStatementDto | null> {
  const response = await api.get<CommissionStatementDto | null>('/commissions/my', { params: { month, year } });
  return response.data;
}

export async function getEmployeeCommissionStatement(userId: string, month: number, year: number): Promise<CommissionStatementDto | null> {
  const response = await api.get<CommissionStatementDto | null>(`/commissions/employee/${userId}`, { params: { month, year } });
  return response.data;
}

export async function markCommissionPayoutPaid(id: string): Promise<void> {
  await api.patch(`/commissions/payouts/${id}/paid`);
}

export async function approveCommissionAdjustment(id: string, legalLimit?: number): Promise<void> {
  await api.post(`/commissions/adjustments/${id}/approve`, { legalLimit });
}

export async function rejectCommissionAdjustment(id: string, reason: string): Promise<void> {
  await api.post(`/commissions/adjustments/${id}/reject`, { reason });
}
