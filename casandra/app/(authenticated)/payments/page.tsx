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
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function PaymentsContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [amount, setAmount] = useState("10.00");
  const [productName, setProductName] = useState("Sample Product");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "success" | "canceled"
  >("idle");

  const cardRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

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
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }
      );
    });

    return () => ctx.revert();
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

  const handlePay = async () => {
    setError("");
    setIsLoading(true);

    try {
      const amountValue = parseFloat(amount);
      if (isNaN(amountValue) || amountValue <= 0) {
        throw new Error("Please enter a valid amount");
      }

      const response = await api.createCheckout(amountValue, {
        productName,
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
    window.history.replaceState({}, "", "/payments");
  };

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Payments" />
      <MainPanel>
        <div className="mx-auto max-w-lg space-y-6">
          {paymentStatus !== "idle" ? (
            <Card ref={statusRef} className="rounded-lg border-[0.5px]">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <div
                  className={`mb-4 flex size-16 items-center justify-center rounded-full ${
                    paymentStatus === "success"
                      ? "bg-green-100 dark:bg-green-900/30"
                      : "bg-orange-100 dark:bg-orange-900/30"
                  }`}
                >
                  <HugeiconsIcon
                    icon={
                      paymentStatus === "success"
                        ? CheckmarkCircle02Icon
                        : Cancel01Icon
                    }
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
                  {paymentStatus === "success"
                    ? "Payment Successful!"
                    : "Payment Canceled"}
                </h2>
                <p className="mb-6 text-center text-sm text-muted-foreground">
                  {paymentStatus === "success"
                    ? "Your payment has been processed successfully."
                    : "Your payment was canceled. No charges were made."}
                </p>
                <Button onClick={resetStatus} className="cursor-pointer">
                  Make Another Payment
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card ref={cardRef} className="rounded-lg border-[0.5px]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <HugeiconsIcon
                    icon={CreditCardIcon}
                    size={20}
                    strokeWidth={2}
                  />
                  Test Payment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {error && (
                  <div className="rounded-lg border-[0.5px] border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                    {error}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="productName">Product Name</Label>
                  <Input
                    id="productName"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="Enter product name"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount">Amount (USD)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      $
                    </span>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      min="0.50"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="pl-7"
                      placeholder="0.00"
                      disabled={isLoading}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Minimum amount: $0.50
                  </p>
                </div>

                <div className="rounded-lg border-[0.5px] border-border bg-muted/30 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Total</span>
                    <span className="font-semibold">
                      ${parseFloat(amount || "0").toFixed(2)} USD
                    </span>
                  </div>
                </div>

                <Button
                  onClick={handlePay}
                  className="w-full cursor-pointer"
                  size="lg"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <HugeiconsIcon
                        icon={Loading03Icon}
                        className="size-4 animate-spin"
                      />
                      Processing...
                    </>
                  ) : (
                    <>
                      <HugeiconsIcon
                        icon={CreditCardIcon}
                        size={18}
                        strokeWidth={2}
                      />
                      Pay with Stripe
                    </>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  You will be redirected to Stripe&apos;s secure checkout page.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </MainPanel>
    </div>
  );
}

export default function PaymentsPage() {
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
      <PaymentsContent />
    </Suspense>
  );
}

