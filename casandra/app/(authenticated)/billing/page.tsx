"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  Cancel01Icon,
  Loading03Icon,
  CreditCardIcon,
  Delete02Icon,
  Add01Icon,
  Download04Icon,
  Invoice02Icon,
  MoreVerticalIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

interface PaymentHistoryItem {
  id: string;
  date: string;
  description: string;
  amount: number;
  currency: string;
  status: "succeeded" | "pending" | "failed" | "refunded";
  receiptUrl: string | null;
  invoicePdf: string | null;
}

function BillingContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "success" | "canceled"
  >("idle");

  // Payment methods state
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryItem[]>([]);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [cardToDelete, setCardToDelete] = useState<PaymentMethod | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSettingDefault, setIsSettingDefault] = useState<string | null>(null);

  const contentRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  // Check for payment success/canceled from Stripe redirect
  useEffect(() => {
    const success = searchParams.get("success");
    const canceled = searchParams.get("canceled");
    const setupSuccess = searchParams.get("setup_success");

    if (success === "true" || setupSuccess === "true") {
      setPaymentStatus("success");
    } else if (canceled === "true") {
      setPaymentStatus("canceled");
    }
  }, [searchParams]);

  // Load payment methods and history
  useEffect(() => {
    const loadBillingData = async () => {
      setIsLoading(true);
      try {
        const [methodsResponse, historyResponse] = await Promise.all([
          api.getPaymentMethods(),
          api.getPaymentHistory(),
        ]);

        if (methodsResponse.success && methodsResponse.data?.paymentMethods) {
          let methods = methodsResponse.data.paymentMethods;

          // If there's only 1 card and it's not default, set it as default
          if (methods.length === 1 && !methods[0].isDefault) {
            methods = [{ ...methods[0], isDefault: true }];
            // Also update on the server
            api.setDefaultPaymentMethod(methods[0].id).catch(() => {
              // Silently fail - the UI already shows it as default
            });
          }

          setPaymentMethods(methods);
        } else {
          setPaymentMethods([]);
        }

        if (historyResponse.success && historyResponse.data?.payments) {
          setPaymentHistory(historyResponse.data.payments);
        } else {
          setPaymentHistory([]);
        }
      } catch {
        toast.error("Failed to load billing data");
        setPaymentMethods([]);
        setPaymentHistory([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadBillingData();
  }, [paymentStatus]);

  // Animations
  useEffect(() => {
    if (contentRef.current && !hasAnimated.current && !isLoading) {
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
  }, [isLoading]);

  useEffect(() => {
    if (paymentStatus !== "idle" && statusRef.current) {
      gsap.fromTo(
        statusRef.current,
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.7)" }
      );
    }
  }, [paymentStatus]);

  const handleAddCard = async () => {
    setIsAddingCard(true);
    try {
      const response = await api.createSetupIntent({
        customerEmail: user?.email,
      });

      if (response.success && response.data?.url) {
        window.location.href = response.data.url;
      } else {
        throw new Error(response.message || "Failed to initiate card setup");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add payment method"
      );
      setIsAddingCard(false);
    }
  };

  const handleSetDefault = async (paymentMethodId: string) => {
    setIsSettingDefault(paymentMethodId);

    const previousMethods = [...paymentMethods];
    setPaymentMethods((prev) =>
      prev.map((pm) => ({
        ...pm,
        isDefault: pm.id === paymentMethodId,
      }))
    );

    try {
      const response = await api.setDefaultPaymentMethod(paymentMethodId);
      if (!response.success) {
        throw new Error(response.message);
      }
      toast.success("Default payment method updated");
    } catch {
      setPaymentMethods(previousMethods);
      toast.error("Failed to update default payment method");
    } finally {
      setIsSettingDefault(null);
    }
  };

  const handleDeleteCard = async () => {
    if (!cardToDelete) return;

    setIsDeleting(true);

    const previousMethods = [...paymentMethods];
    setPaymentMethods((prev) => prev.filter((pm) => pm.id !== cardToDelete.id));
    setShowDeleteDialog(false);

    try {
      const response = await api.deletePaymentMethod(cardToDelete.id);
      if (!response.success) {
        throw new Error(response.message);
      }
      toast.success("Payment method removed");
    } catch {
      setPaymentMethods(previousMethods);
      toast.error("Failed to remove payment method");
    } finally {
      setIsDeleting(false);
      setCardToDelete(null);
    }
  };

  const resetStatus = () => {
    setPaymentStatus("idle");
    window.history.replaceState({}, "", "/billing");
  };

  const getCardBrandIcon = (brand: string) => {
    switch (brand.toLowerCase()) {
      case "visa":
        return { bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-600 dark:text-blue-400" };
      case "mastercard":
        return { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-600 dark:text-orange-400" };
      case "amex":
        return { bg: "bg-indigo-100 dark:bg-indigo-900/30", text: "text-indigo-600 dark:text-indigo-400" };
      default:
        return { bg: "bg-muted", text: "text-muted-foreground" };
    }
  };

  const formatCardBrand = (brand: string) => {
    switch (brand.toLowerCase()) {
      case "visa":
        return "Visa";
      case "mastercard":
        return "Mastercard";
      case "amex":
        return "American Express";
      case "discover":
        return "Discover";
      default:
        return brand.charAt(0).toUpperCase() + brand.slice(1);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatAmount = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  };

  const getStatusBadge = (status: PaymentHistoryItem["status"]) => {
    switch (status) {
      case "succeeded":
        return { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-400", label: "Paid" };
      case "pending":
        return { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-700 dark:text-yellow-400", label: "Pending" };
      case "failed":
        return { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-700 dark:text-red-400", label: "Failed" };
      case "refunded":
        return { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-700 dark:text-gray-400", label: "Refunded" };
      default:
        return { bg: "bg-muted", text: "text-muted-foreground", label: status };
    }
  };

  // Payment status screen
  if (paymentStatus !== "idle") {
    const isSuccess = paymentStatus === "success";
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Billing" />
        <MainPanel>
          <div className="flex items-center justify-center min-h-[60vh]">
            <div
              ref={statusRef}
              className="rounded-lg border-[0.5px] border-border bg-foreground/5 p-8 max-w-md w-full"
            >
              <div className="flex flex-col items-center justify-center">
                <div
                  className={cn(
                    "mb-4 flex size-16 items-center justify-center rounded-full",
                    isSuccess
                      ? "bg-green-100 dark:bg-green-900/30"
                      : "bg-orange-100 dark:bg-orange-900/30"
                  )}
                >
                  <HugeiconsIcon
                    icon={isSuccess ? CheckmarkCircle02Icon : Cancel01Icon}
                    size={32}
                    strokeWidth={2}
                    className={
                      isSuccess
                        ? "text-green-600 dark:text-green-400"
                        : "text-orange-600 dark:text-orange-400"
                    }
                  />
                </div>
                <h2 className="mb-2 text-xl font-semibold">
                  {isSuccess ? "Card Added Successfully!" : "Setup Canceled"}
                </h2>
                <p className="mb-6 text-center text-sm text-muted-foreground">
                  {isSuccess
                    ? "Your payment method has been saved and can now be used for study charges."
                    : "Card setup was canceled. No payment method was added."}
                </p>
                <Button onClick={resetStatus} className="cursor-pointer">
                  Return to Billing
                </Button>
              </div>
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Billing" />
        <MainPanel>
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="space-y-6 max-w-2xl w-full">
              <Skeleton className="h-[200px] rounded-lg" />
              <Skeleton className="h-[300px] rounded-lg" />
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Billing" />

      <MainPanel>
        <div className="flex items-start justify-center min-h-[60vh] pt-8">
          <div ref={contentRef} className="space-y-8 max-w-2xl w-full">
            {/* Payment Methods Section */}
            <div>
              <div className="mb-4">
                <h2 className="text-base font-semibold mb-1">Payment Methods</h2>
                <p className="text-sm text-muted-foreground">
                  Your default payment method will be automatically charged when you launch a study.
                </p>
              </div>

              <div className="rounded-lg bg-foreground/5">
                {paymentMethods.length === 0 ? (
                  <div className="p-8 text-center">
                    <div className="flex items-center justify-center size-12 rounded-full bg-muted/50 mb-3 mx-auto">
                      <HugeiconsIcon
                        icon={CreditCardIcon}
                        size={20}
                        className="text-muted-foreground"
                      />
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">
                      No payment methods added yet
                    </p>
                    <Button
                      onClick={handleAddCard}
                      disabled={isAddingCard}
                      className="cursor-pointer"
                    >
                      {isAddingCard ? (
                        <>
                          <HugeiconsIcon
                            icon={Loading03Icon}
                            size={14}
                            className="animate-spin mr-1.5"
                          />
                          Setting up...
                        </>
                      ) : (
                        <>
                          <HugeiconsIcon
                            icon={Add01Icon}
                            size={14}
                            className="mr-1.5"
                          />
                          Add Payment Method
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {paymentMethods.map((pm) => {
                      const brandStyle = getCardBrandIcon(pm.brand);
                      const isOnlyCard = paymentMethods.length === 1;

                      return (
                        <div
                          key={pm.id}
                          className="flex items-center justify-between p-4"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={cn(
                                "flex items-center justify-center size-10 rounded-lg",
                                brandStyle.bg
                              )}
                            >
                              <HugeiconsIcon
                                icon={CreditCardIcon}
                                size={20}
                                className={brandStyle.text}
                              />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">
                                  {formatCardBrand(pm.brand)} •••• {pm.last4}
                                </span>
                                {pm.isDefault && (
                                  <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Expires {pm.expMonth.toString().padStart(2, "0")}
                                /{pm.expYear}
                              </p>
                            </div>
                          </div>

                          {/* Only show menu if there are multiple cards or card is not default */}
                          {(!isOnlyCard || !pm.isDefault) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="h-8 w-8 cursor-pointer"
                                >
                                  <HugeiconsIcon icon={MoreVerticalIcon} size={16} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                {!pm.isDefault && (
                                  <DropdownMenuItem
                                    className="cursor-pointer"
                                    onClick={() => handleSetDefault(pm.id)}
                                    disabled={isSettingDefault === pm.id}
                                  >
                                    <HugeiconsIcon
                                      icon={isSettingDefault === pm.id ? Loading03Icon : Tick02Icon}
                                      size={14}
                                      className={cn("mr-2", isSettingDefault === pm.id && "animate-spin")}
                                    />
                                    Set as default
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  className="cursor-pointer text-destructive focus:text-destructive"
                                  onClick={() => {
                                    setCardToDelete(pm);
                                    setShowDeleteDialog(true);
                                  }}
                                >
                                  <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-2" />
                                  Remove card
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      );
                    })}

                    {/* Add card button as last row */}
                    <button
                      className="w-full p-4 flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground hover:bg-foreground/[0.02] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={handleAddCard}
                      disabled={isAddingCard}
                    >
                      {isAddingCard ? (
                        <>
                          <div className="flex items-center justify-center size-10 rounded-lg bg-muted/50">
                            <HugeiconsIcon
                              icon={Loading03Icon}
                              size={20}
                              className="animate-spin"
                            />
                          </div>
                          <span>Setting up...</span>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-center size-10 rounded-lg bg-muted/50">
                            <HugeiconsIcon icon={Add01Icon} size={20} />
                          </div>
                          <span>Add payment method</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Payment History Section */}
            <div>
              <div className="mb-4">
                <h2 className="text-base font-semibold mb-1">Payment History</h2>
                <p className="text-sm text-muted-foreground">
                  View your past charges and download invoices.
                </p>
              </div>

              {paymentHistory.length === 0 ? (
                <div className="rounded-lg border-[0.5px] border-border bg-foreground/5 p-8 text-center">
                  <div className="flex items-center justify-center size-12 rounded-full bg-muted/50 mb-3 mx-auto">
                    <HugeiconsIcon
                      icon={Invoice02Icon}
                      size={20}
                      className="text-muted-foreground"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    No payment history yet
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border-[0.5px] border-border overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border bg-foreground/5">
                        <th className="text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wider py-3 px-4">
                          Date
                        </th>
                        <th className="text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wider py-3 px-4">
                          Description
                        </th>
                        <th className="text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wider py-3 px-4">
                          Status
                        </th>
                        <th className="text-right text-[10px] font-medium text-muted-foreground uppercase tracking-wider py-3 px-4">
                          Amount
                        </th>
                        <th className="text-right text-[10px] font-medium text-muted-foreground uppercase tracking-wider py-3 px-4">
                          Invoice
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paymentHistory.map((payment) => {
                        const statusBadge = getStatusBadge(payment.status);
                        return (
                          <tr
                            key={payment.id}
                            className="border-b border-border last:border-0 group hover:bg-foreground/[0.02]"
                          >
                            <td className="py-3 px-4 text-xs text-muted-foreground">
                              {formatDate(payment.date)}
                            </td>
                            <td className="py-3 px-4 text-sm">
                              {payment.description}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={cn(
                                  "inline-flex px-2 py-0.5 rounded text-[10px] font-medium",
                                  statusBadge.bg,
                                  statusBadge.text
                                )}
                              >
                                {statusBadge.label}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-sm text-right tabular-nums font-medium">
                              {formatAmount(payment.amount, payment.currency)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {(payment.invoicePdf || payment.receiptUrl) && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      className="h-7 w-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                                      onClick={() => {
                                        const url = payment.invoicePdf || payment.receiptUrl;
                                        if (url) window.open(url, "_blank");
                                      }}
                                    >
                                      <HugeiconsIcon icon={Download04Icon} size={14} />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {payment.invoicePdf ? "Download invoice" : "View receipt"}
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </MainPanel>

      {/* Delete Card Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Remove Payment Method</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this payment method?
            </DialogDescription>
          </DialogHeader>
          {cardToDelete && (
            <div className="py-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-foreground/5 border-[0.5px] border-border">
                <div
                  className={cn(
                    "flex items-center justify-center size-10 rounded-lg",
                    getCardBrandIcon(cardToDelete.brand).bg
                  )}
                >
                  <HugeiconsIcon
                    icon={CreditCardIcon}
                    size={20}
                    className={getCardBrandIcon(cardToDelete.brand).text}
                  />
                </div>
                <div>
                  <span className="text-sm font-medium">
                    {formatCardBrand(cardToDelete.brand)} ••••{" "}
                    {cardToDelete.last4}
                  </span>
                  <p className="text-xs text-muted-foreground">
                    Expires{" "}
                    {cardToDelete.expMonth.toString().padStart(2, "0")}/
                    {cardToDelete.expYear}
                  </p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteCard}
              disabled={isDeleting}
              className="cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    size={14}
                    className="animate-spin mr-1.5"
                  />
                  Removing...
                </>
              ) : (
                "Remove"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
