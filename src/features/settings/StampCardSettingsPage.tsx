import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gift, Stamp } from 'lucide-react';
import { api, dataOf, errorMessage } from '@/shared/api/client';
import {
  dateTime,
  money,
  titleCase,
} from '@/shared/lib/format';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  useToast,
} from '@/shared/ui';

type StampCardPayload = {
  enabled: boolean;
  stampsRequired: number;
  title: string;
  subtitle: string;
  updatedAt?: string | null;
};

type RedemptionRow = {
  orderId: string;
  orderNumber: string;
  status: string;
  freeDrinkDiscount: number;
  stampApplied: boolean;
  createdAt: string;
  completedAt?: string | null;
  customer: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
  };
};

type CustomerRow = {
  customerId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  freeDrinksEarned: number;
  stamps: number;
  lifetimeStamps: number;
  updatedAt: string;
};

type RedemptionsPayload = {
  redemptions: RedemptionRow[];
  customers: CustomerRow[];
};

export function StampCardSettingsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(true);
  const [stampsRequired, setStampsRequired] = useState('8');
  const [title, setTitle] = useState('Stamp Card');
  const [subtitle, setSubtitle] = useState(
    'Collect 8 drinks on the app — the 9th is free',
  );

  const q = useQuery({
    queryKey: ['stamp-card-settings'],
    queryFn: async () =>
      dataOf<StampCardPayload>(await api.get('/admin/settings/stamp-card')),
  });

  const redemptions = useQuery({
    queryKey: ['stamp-card-redemptions'],
    queryFn: async () =>
      dataOf<RedemptionsPayload>(
        await api.get('/admin/settings/stamp-card/redemptions', {
          params: { limit: 50 },
        }),
      ),
  });

  useEffect(() => {
    if (!q.data) return;
    setEnabled(q.data.enabled);
    setStampsRequired(String(q.data.stampsRequired));
    setTitle(q.data.title);
    setSubtitle(q.data.subtitle);
  }, [q.data]);

  const save = useMutation({
    mutationFn: async () =>
      api.patch('/admin/settings/stamp-card', {
        enabled,
        stampsRequired: Number(stampsRequired),
        title,
        subtitle,
      }),
    onSuccess: () => {
      toast('Stamp card settings saved — mobile app will use these values');
      void qc.invalidateQueries({ queryKey: ['stamp-card-settings'] });
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  if (q.isLoading) {
    return (
      <div className="page-enter space-y-4">
        <PageHeader title="Stamp card" />
        <Skeleton className="h-48 w-full max-w-xl" />
      </div>
    );
  }

  if (q.isError) {
    return (
      <ErrorState
        title="Could not load stamp card settings"
        onRetry={() => void q.refetch()}
      />
    );
  }

  const required = Math.max(1, Number(stampsRequired) || 8);

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        title="Stamp card"
        description="Digital loyalty card. Each product awards the stamps set on that product (default 1 per unit). After the required stamps, the next drink is free — then the card resets."
      />

      <section className="card max-w-xl space-y-5 p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 items-center justify-center rounded-lg bg-[var(--muted)] text-[var(--foreground)]">
            <Stamp size={16} aria-hidden />
          </span>
          <div>
            <h2 className="section-title">Loyalty rules</h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Default: collect {required} stamps → drink #{required + 1} is free.
              When that free order is marked Complete, stamps reset and the
              customer starts a new cycle.
            </p>
          </div>
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4"
          />
          <span className="font-medium">Enable stamp card in the app</span>
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium text-[var(--foreground)]">
            Stamps required for a free drink
          </span>
          <Input
            type="number"
            min={1}
            max={50}
            value={stampsRequired}
            onChange={(e) => setStampsRequired(e.target.value)}
          />
          <span className="text-xs text-[var(--muted-foreground)]">
            Example: 8 means the 9th drink ordered through the app is free.
          </span>
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium text-[var(--foreground)]">Title</span>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
          />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium text-[var(--foreground)]">Subtitle</span>
          <Input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            maxLength={200}
          />
        </label>

        <Button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
        >
          {save.isPending ? 'Saving…' : 'Save stamp card'}
        </Button>
      </section>

      <section className="card space-y-4 p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 items-center justify-center rounded-lg bg-[var(--muted)] text-[var(--foreground)]">
            <Gift size={16} aria-hidden />
          </span>
          <div>
            <h2 className="section-title">Free drink record</h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Customers who redeemed a free drink, and recent free-drink orders.
            </p>
          </div>
        </div>

        {redemptions.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : redemptions.isError ? (
          <ErrorState
            title="Could not load free drink record"
            onRetry={() => void redemptions.refetch()}
          />
        ) : (
          <div className="space-y-8">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[var(--foreground)]">
                Customers with free drinks
              </h3>
              {!redemptions.data?.customers.length ? (
                <EmptyState
                  title="No free drinks yet"
                  message="When a customer redeems and the order is completed, they appear here."
                  icon={Gift}
                />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Free drinks</th>
                        <th>Current stamps</th>
                        <th>Lifetime stamps</th>
                        <th>Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {redemptions.data.customers.map((c) => (
                        <tr key={c.customerId}>
                          <td>
                            <Link
                              to={`/customers/${c.customerId}`}
                              className="font-semibold text-[var(--primary)] hover:underline"
                            >
                              {c.name}
                            </Link>
                            <div className="text-xs text-[var(--muted-foreground)]">
                              {c.email || c.phone || '—'}
                            </div>
                          </td>
                          <td className="font-semibold">{c.freeDrinksEarned}</td>
                          <td>{c.stamps}</td>
                          <td>{c.lifetimeStamps}</td>
                          <td className="text-[var(--muted-foreground)]">
                            {dateTime(c.updatedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-[var(--foreground)]">
                Recent free-drink orders
              </h3>
              {!redemptions.data?.redemptions.length ? (
                <EmptyState
                  title="No redemption orders"
                  message="Orders that used a stamp-card free drink will list here."
                  icon={Stamp}
                />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Status</th>
                        <th>Discount</th>
                        <th>Card reset</th>
                        <th>Placed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {redemptions.data.redemptions.map((r) => (
                        <tr key={r.orderId}>
                          <td>
                            <Link
                              to={`/orders/${r.orderId}`}
                              className="font-semibold text-[var(--primary)] hover:underline"
                            >
                              #{r.orderNumber}
                            </Link>
                          </td>
                          <td>
                            <Link
                              to={`/customers/${r.customer.id}`}
                              className="font-medium text-[var(--foreground)] hover:underline"
                            >
                              {r.customer.name}
                            </Link>
                            <div className="text-xs text-[var(--muted-foreground)]">
                              {r.customer.email || r.customer.phone || '—'}
                            </div>
                          </td>
                          <td>
                            <Badge
                              tone={
                                r.status === 'COMPLETED'
                                  ? 'green'
                                  : r.status === 'DECLINED'
                                    ? 'amber'
                                    : 'blue'
                              }
                            >
                              {titleCase(r.status)}
                            </Badge>
                          </td>
                          <td className="font-semibold">
                            {money(r.freeDrinkDiscount)}
                          </td>
                          <td>
                            <Badge tone={r.stampApplied ? 'green' : 'gray'}>
                              {r.stampApplied ? 'Yes' : 'Pending'}
                            </Badge>
                          </td>
                          <td className="text-[var(--muted-foreground)]">
                            {dateTime(r.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
