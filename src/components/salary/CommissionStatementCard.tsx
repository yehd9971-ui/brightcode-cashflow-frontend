'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CommissionStatementDto, CommissionStatus } from '@/types/api';
import { approveCommissionAdjustment, markCommissionPayoutPaid, rejectCommissionAdjustment } from '@/lib/services/commissions';
import { Card, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { formatAmount } from '@/utils/formatters';
import { DollarSign, Clock3, Gift, Target } from 'lucide-react';

function getErrorMessage(error: unknown, fallback: string): string {
  const apiError = error as { response?: { data?: { message?: string } } };
  return apiError.response?.data?.message ?? fallback;
}

function statusBadge(status: CommissionStatus) {
  const variants = {
    PENDING: 'warning',
    PAYABLE: 'success',
    FORFEITED: 'neutral',
    PAID: 'info',
  } as const;
  return <Badge variant={variants[status]} size="sm">{status}</Badge>;
}

export function CommissionStatementCard({ statement, admin = false }: { statement: CommissionStatementDto; admin?: boolean }) {
  const queryClient = useQueryClient();
  const [legalLimits, setLegalLimits] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['salary'] });
    queryClient.invalidateQueries({ queryKey: ['commission'] });
  };
  const paidMutation = useMutation({
    mutationFn: markCommissionPayoutPaid,
    onSuccess: () => { toast.success('Payout marked as paid'); refresh(); },
    onError: (error: unknown) => toast.error(getErrorMessage(error, 'Failed to mark payout as paid')),
  });
  const approveMutation = useMutation({
    mutationFn: ({ id, legalLimit }: { id: string; legalLimit?: number }) => approveCommissionAdjustment(id, legalLimit),
    onSuccess: () => { toast.success('Adjustment approved'); refresh(); },
    onError: (error: unknown) => toast.error(getErrorMessage(error, 'Failed to approve adjustment')),
  });
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectCommissionAdjustment(id, reason),
    onSuccess: () => { toast.success('Adjustment rejected'); refresh(); },
    onError: (error: unknown) => toast.error(getErrorMessage(error, 'Failed to reject adjustment')),
  });
  const payout = (component: string) => statement.payouts.find((item) => item.component === component);
  const cards = [
    { title: 'Base commission', value: statement.baseCommission, icon: <Target className="w-5 h-5" />, component: 'BASE' },
    { title: 'Additional commission', value: statement.extraCommission, icon: <DollarSign className="w-5 h-5" />, component: 'EXTRA' },
    { title: 'Minutes commission', value: statement.minutesCommission, icon: <Clock3 className="w-5 h-5" />, component: 'MINUTES' },
    { title: 'Continuity bonus', value: statement.continuityCommission, icon: <Gift className="w-5 h-5" />, component: 'CONTINUITY' },
  ];
  const days = statement.details?.days ?? [];
  const deals = statement.details?.baseDeals ?? [];
  const minuteLines = statement.details?.minuteLines ?? [];

  return (
    <div className="space-y-4" data-testid="commission-statement">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {cards.map((card) => {
          const item = payout(card.component);
          return (
            <div key={card.component} className="space-y-2">
              <StatCard title={card.title} value={formatAmount(card.value)} icon={card.icon} />
              <div className="flex items-center justify-between gap-2 px-1">
                {item ? statusBadge(item.status) : null}
                {item ? <span className="text-xs text-gray-500">Payout {item.payoutMonth}/{item.payoutYear}</span> : null}
              </div>
              {admin && item?.status === 'PAYABLE' && (
                <Button size="sm" variant="outline" onClick={() => paidMutation.mutate(item.id)} loading={paidMutation.isPending}>
                  Mark paid
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <Card title="Targets and monthly minutes">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 text-sm">
          <div><p className="text-gray-500">Base deals</p><p className="font-semibold">{formatAmount(statement.baseDealsTotal)}</p></div>
          <div><p className="text-gray-500">New qualified deals</p><p className="font-semibold">{formatAmount(statement.newQualifiedDealsTotal)}</p></div>
          <div><p className="text-gray-500">Qualified collections</p><p className="font-semibold">{formatAmount(statement.qualifiedCollectionsTotal)}</p></div>
          <div><p className="text-gray-500">Additional tier</p><p className="font-semibold">{statement.extraTierThreshold ? formatAmount(statement.extraTierThreshold) : 'Not reached'}</p></div>
          <div><p className="text-gray-500">Actual / credited minutes</p><p className="font-semibold">{statement.actualMinutes} / {statement.creditedMinutes}</p></div>
          <div><p className="text-gray-500">Initial extra minutes</p><p className="font-semibold">{statement.initialExtraMinutes}</p></div>
          <div><p className="text-gray-500">Deficit / adjusted deduction</p><p className="font-semibold">{statement.deficitMinutes} / {Number(statement.deficitMinutes) * 2.5}</p></div>
          <div><p className="text-gray-500">Net extra minutes</p><p className="font-semibold text-indigo-700">{statement.netExtraMinutes}</p></div>
          <div><p className="text-gray-500">Missing calls this month</p><p className="font-semibold text-red-600">{statement.details?.missingCalls ?? 0}</p></div>
          <div><p className="text-gray-500">Projected commission</p><p className="font-semibold">{formatAmount(statement.projectedCommission)}</p></div>
          <div><p className="text-gray-500">Payable + paid</p><p className="font-semibold text-green-700">{formatAmount(statement.payableCommission)}</p></div>
        </div>
      </Card>

      {days.length > 0 && (
        <Card title="Daily call and minute details">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50"><tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Calls</th><th className="px-3 py-2 text-left">Minutes actual/credited</th><th className="px-3 py-2 text-left">Path</th><th className="px-3 py-2 text-left">Missing</th><th className="px-3 py-2 text-left">Deficit</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {days.map((day) => (
                  <tr key={day.dateEgypt}>
                    <td className="px-3 py-2">{day.dateEgypt}</td>
                    <td className="px-3 py-2">{day.totalCalls}/{day.requiredCalls} ({day.answeredCalls} answered)</td>
                    <td className="px-3 py-2">{day.actualMinutes}/{day.creditedMinutes}</td>
                    <td className="px-3 py-2">{day.targetPath.replaceAll('_', ' ')}</td>
                    <td className="px-3 py-2">{day.missingCalls} calls, {day.remainingMinutes} min</td>
                    <td className="px-3 py-2">{day.deficitMinutes} (−{day.adjustedDeficitMinutes} extra min)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {deals.length > 0 && (
          <Card title="Deal commission breakdown">
            <div className="divide-y divide-gray-100">
              {deals.map((deal) => (
                <div key={deal.dealId} className="p-3 flex items-center justify-between gap-3 text-sm">
                  <div><p className="font-medium">{deal.service}</p><p className="text-xs text-gray-500">{deal.newQualified ? 'New qualified deal' : 'Base target only'}</p></div>
                  <div className="text-right"><p>{formatAmount(deal.amount)}</p><p className="text-green-700">{formatAmount(deal.commission)}</p></div>
                </div>
              ))}
            </div>
          </Card>
        )}
        {minuteLines.length > 0 && (
          <Card title="Progressive minute pricing">
            <div className="divide-y divide-gray-100">
              {minuteLines.map((line) => (
                <div key={line.fromMinute} className="p-3 flex justify-between text-sm">
                  <span>{line.minutes} min × {line.rate} EGP</span><span className="font-medium">{formatAmount(line.amount)}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {statement.adjustments && statement.adjustments.length > 0 && (
        <Card title="Commission adjustments">
          <div className="divide-y divide-gray-100">
            {statement.adjustments.map((adjustment) => (
              <div key={adjustment.id} className="p-4 space-y-3">
                <div className="flex justify-between gap-4">
                  <div><p className="text-sm text-gray-700">{adjustment.reason}</p><p className="text-xs text-gray-500">Target {adjustment.targetMonth}/{adjustment.targetYear}</p></div>
                  <div className="text-right"><p className={Number(adjustment.amount) < 0 ? 'text-red-600 font-semibold' : 'text-green-700 font-semibold'}>{formatAmount(adjustment.amount)}</p><Badge size="sm" variant={adjustment.status === 'APPROVED' ? 'success' : adjustment.status === 'REJECTED' ? 'neutral' : 'warning'}>{adjustment.status}</Badge></div>
                </div>
                {admin && adjustment.status === 'PENDING' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {Number(adjustment.amount) < 0 && (
                      <Input label="Legal recovery limit (EGP)" type="number" min={0} value={legalLimits[adjustment.id] ?? ''} onChange={(event) => setLegalLimits({ ...legalLimits, [adjustment.id]: event.target.value })} />
                    )}
                    <Input label="Rejection reason" value={rejectReasons[adjustment.id] ?? ''} onChange={(event) => setRejectReasons({ ...rejectReasons, [adjustment.id]: event.target.value })} />
                    <div className="flex gap-2 md:col-span-2">
                      <Button size="sm" onClick={() => approveMutation.mutate({ id: adjustment.id, legalLimit: Number(adjustment.amount) < 0 ? Number(legalLimits[adjustment.id]) : undefined })} loading={approveMutation.isPending}>Approve</Button>
                      <Button size="sm" variant="danger" disabled={(rejectReasons[adjustment.id] ?? '').trim().length < 3} onClick={() => rejectMutation.mutate({ id: adjustment.id, reason: rejectReasons[adjustment.id] })} loading={rejectMutation.isPending}>Reject</Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
