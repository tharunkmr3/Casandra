"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CreditCardIcon,
  CheckmarkCircle02Icon,
  Cancel01Icon,
  Loading03Icon,
  Add01Icon,
  Invoice01Icon,
  Calendar01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatsCard } from "@/components/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

function BillingContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "success" | "canceled">("idle");

  const contentRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const success = searchParams.get("success");
    const canceled = searchParams.get("canceled");

    if (success === "true") {
      setPaymentStatus("success");
    } else if (canceled === "true") {
      setPaymentStatus("canceled");
    }
  }, [searchParams]);

  useEffect(() => {
    if (contentRef.current && !hasAnimated.current) {
      hasAnimated.current = true;
      gsap.fromTo(
        contentRef.current.children,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.1,
          ease: "power3.out",
        }
      );
    }
  }, []);

  useEffect(() => {
    if (paymentStatus !== "idle" && statusRef.current) {
      gsap.fromTo(
        statusRef.current,
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.7)" }
      );
    }
  }, [paymentStatus]);

  const handleAddCredits = async (amount: number) => {
    setError("");
    setIsLoading(true);

    try {
      const response = await api.createCheckout(amount, {
        productName: `${amount} Credits`,
        customerEmail: user?.email,
      });

      if (response.success && response.data?.checkoutUrl) {
        window.location.href = response.data.checkoutUrl;
      } else {
        throw new Error(response.message || "Failed to create checkout");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed");
      setIsLoading(false);
    }
  };

  const resetStatus = () => {
    setPaymentStatus("idle");
    window.history.replaceState({}, "", "/billing");
  };

  // Mock data for billing info
  const billingInfo = {
    currentBalance: 250.0,
    totalSpent: 1500.0,
    activeStudies: 3,
    pendingPayouts: 75.0,
  };

  const invoices = [
    { id: "INV-001", date: "2025-12-15", amount: 100.0, status: "paid" },
    { id: "INV-002", date: "2025-11-28", amount: 250.0, status: "paid" },
    { id: "INV-003", date: "2025-11-10", amount: 50.0, status: "paid" },
  ];

  const creditPackages = [
    { amount: 50, bonus: 0 },
    { amount: 100, bonus: 5 },
    { amount: 250, bonus: 25 },
    { amount: 500, bonus: 75 },
  ];

  if (paymentStatus !== "idle") {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Billing" />
        <MainPanel>
          <div className="mx-auto max-w-lg">
            <Card ref={statusRef} className="rounded-lg border-[0.5px]">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <div
                  className={cn(
                    "mb-4 flex size-16 items-center justify-center rounded-full",
                    paymentStatus === "success"
                      ? "bg-green-100 dark:bg-green-900/30"
                      : "bg-orange-100 dark:bg-orange-900/30"
                  )}
                >
                  <HugeiconsIcon
                    icon={paymentStatus === "success" ? CheckmarkCircle02Icon : Cancel01Icon}
                    size={32}
                    strokeWidth={2}
                    className={
                      paymentStatus === "success"
                        ? "text-green-600 dark:text-green-400"
                        : "text-orange-600 dark:text-orange-400"
                    }
                  />
                </div>
                <h2 className="mb-2 text-xl font-semibold">
                  {paymentStatus === "success" ? "Payment Successful!" : "Payment Canceled"}
                </h2>
                <p className="mb-6 text-center text-sm text-muted-foreground">
                  {paymentStatus === "success"
                    ? "Your credits have been added to your account."
                    : "Your payment was canceled. No charges were made."}
                </p>
                <Button onClick={resetStatus} className="cursor-pointer">
                  Return to Billing
                </Button>
              </CardContent>
            </Card>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Billing">
        <Button className="cursor-pointer" size="sm">
          <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
          Add Credits
        </Button>
      </PageHeader>

      <MainPanel>
        <div ref={contentRef} className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Current Balance"
              value={`$${billingInfo.currentBalance.toFixed(2)}`}
              icon={Wallet01Icon}
              delay={0}
            />
            <StatsCard
              title="Total Spent"
              value={`$${billingInfo.totalSpent.toFixed(2)}`}
              icon={CreditCardIcon}
              delay={1}
            />
            <StatsCard
              title="Active Studies"
              value={billingInfo.activeStudies}
              icon={Calendar01Icon}
              delay={2}
            />
            <StatsCard
              title="Pending Payouts"
              value={`$${billingInfo.pendingPayouts.toFixed(2)}`}
              icon={Invoice01Icon}
              delay={3}
            />
          </div>

          {error && (
            <div className="rounded-lg border-[0.5px] border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Tabs */}
          <Tabs defaultValue="credits" className="space-y-6">
            <TabsList>
              <TabsTrigger value="credits" className="cursor-pointer">
                Add Credits
              </TabsTrigger>
              <TabsTrigger value="invoices" className="cursor-pointer">
                Invoices
              </TabsTrigger>
              <TabsTrigger value="payment-methods" className="cursor-pointer">
                Payment Methods
              </TabsTrigger>
            </TabsList>

            <TabsContent value="credits" className="space-y-4">
              <Card className="rounded-lg border-[0.5px]">
                <CardHeader>
                  <CardTitle className="text-base">Purchase Credits</CardTitle>
                  <CardDescription>
                    Credits are used to pay participant rewards for your studies
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {creditPackages.map((pkg) => (
                      <Card
                        key={pkg.amount}
                        className={cn(
                          "relative overflow-hidden rounded-lg border-[0.5px] cursor-pointer transition-all duration-200",
                          "hover:border-primary/50 hover:shadow-md"
                        )}
                        onClick={() => handleAddCredits(pkg.amount)}
                      >
                        {pkg.bonus > 0 && (
                          <div className="absolute top-2 right-2">
                            <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                              +${pkg.bonus} bonus
                            </Badge>
                          </div>
                        )}
                        <CardContent className="pt-6">
                          <div className="text-center">
                            <p className="text-3xl font-semibold">${pkg.amount}</p>
                            <p className="text-sm text-muted-foreground mt-1">
                              {pkg.bonus > 0
                                ? `Get ${pkg.amount + pkg.bonus} credits`
                                : `${pkg.amount} credits`}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="invoices" className="space-y-4">
              <Card className="rounded-lg border-[0.5px]">
                <CardHeader>
                  <CardTitle className="text-base">Invoice History</CardTitle>
                  <CardDescription>View and download your past invoices</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {invoices.map((invoice) => (
                      <div
                        key={invoice.id}
                        className="flex items-center justify-between rounded-lg border-[0.5px] border-border p-4 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex size-10 items-center justify-center rounded-lg bg-muted/50">
                            <HugeiconsIcon
                              icon={Invoice01Icon}
                              size={18}
                              strokeWidth={2}
                              className="text-muted-foreground"
                            />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{invoice.id}</p>
                            <p className="text-xs text-muted-foreground">{invoice.date}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <p className="text-sm font-semibold tabular-nums">
                            ${invoice.amount.toFixed(2)}
                          </p>
                          <Badge
                            variant="secondary"
                            className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          >
                            {invoice.status}
                          </Badge>
                          <Button variant="ghost" size="sm" className="cursor-pointer">
                            Download
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="payment-methods" className="space-y-4">
              <Card className="rounded-lg border-[0.5px]">
                <CardHeader>
                  <CardTitle className="text-base">Payment Methods</CardTitle>
                  <CardDescription>Manage your payment methods for purchases</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border-[0.5px] border-border p-4">
                      <div className="flex items-center gap-4">
                        <div className="flex size-10 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600">
                          <HugeiconsIcon
                            icon={CreditCardIcon}
                            size={18}
                            strokeWidth={2}
                            className="text-white"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-medium">•••• •••• •••• 4242</p>
                          <p className="text-xs text-muted-foreground">Expires 12/26</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">Default</Badge>
                        <Button variant="ghost" size="sm" className="cursor-pointer">
                          Edit
                        </Button>
                      </div>
                    </div>

                    <Button variant="outline" className="w-full cursor-pointer">
                      <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} />
                      Add Payment Method
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </MainPanel>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center">
          <HugeiconsIcon
            icon={Loading03Icon}
            className="size-8 animate-spin text-muted-foreground"
          />
        </div>
      }
    >
      <BillingContent />
    </Suspense>
  );
}

