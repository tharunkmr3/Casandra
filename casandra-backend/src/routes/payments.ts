import { Router, Request, Response } from "express";
import Stripe from "stripe";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";

const router = Router();

// Initialize Stripe only if key is available
const stripeKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeKey
  ? new Stripe(stripeKey, {
      apiVersion: "2025-12-15.clover",
    })
  : null;

interface CreateCheckoutRequest {
  amount: number;
  currency?: string;
  productName?: string;
  customerEmail?: string;
}

// Helper to get or create Stripe customer
async function getOrCreateStripeCustomer(
  userId: string,
  email: string
): Promise<string> {
  // Check if user already has a Stripe customer ID
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .single();

  if (profile?.stripe_customer_id) {
    return profile.stripe_customer_id;
  }

  // Create new Stripe customer
  if (!stripe) {
    throw new Error("Stripe is not configured");
  }

  const customer = await stripe.customers.create({
    email,
    metadata: { userId },
  });

  // Save customer ID to profile
  await supabaseAdmin
    .from("profiles")
    .update({ stripe_customer_id: customer.id })
    .eq("id", userId);

  return customer.id;
}

interface CreateCheckoutResponse {
  success: boolean;
  message: string;
  data?: {
    checkoutUrl: string;
    sessionId: string;
  };
  error?: string;
}

// Create a checkout session
router.post(
  "/create-checkout",
  async (
    req: Request<object, CreateCheckoutResponse, CreateCheckoutRequest>,
    res: Response<CreateCheckoutResponse>
  ) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured. Please add STRIPE_SECRET_KEY to your environment.",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const {
        amount,
        currency = "usd",
        productName = "Sample Product",
        customerEmail,
      } = req.body;

      if (!amount || amount <= 0) {
        res.status(400).json({
          success: false,
          message: "Valid amount is required",
          error: "INVALID_AMOUNT",
        });
        return;
      }

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency,
              product_data: {
                name: productName,
              },
              unit_amount: Math.round(amount * 100), // Convert to cents
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: `${process.env.FRONTEND_URL}/payments?success=true&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL}/payments?canceled=true`,
        ...(customerEmail && { customer_email: customerEmail }),
      });

      res.json({
        success: true,
        message: "Checkout session created successfully",
        data: {
          checkoutUrl: session.url!,
          sessionId: session.id,
        },
      });
    } catch (error) {
      console.error("Stripe checkout error:", error);
      res.status(500).json({
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to create checkout",
        error: "CHECKOUT_ERROR",
      });
    }
  }
);

// Get checkout session status
router.get(
  "/session/:sessionId",
  async (
    req: Request<{ sessionId: string }>,
    res: Response
  ) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured. Please add STRIPE_SECRET_KEY to your environment.",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const { sessionId } = req.params;

      const session = await stripe.checkout.sessions.retrieve(sessionId);

      res.json({
        success: true,
        message: "Session retrieved successfully",
        data: {
          id: session.id,
          status: session.status,
          paymentStatus: session.payment_status,
          amountTotal: session.amount_total ? session.amount_total / 100 : 0,
          currency: session.currency,
          customerEmail: session.customer_email,
        },
      });
    } catch (error) {
      console.error("Get session error:", error);
      res.status(500).json({
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to get session",
        error: "SESSION_ERROR",
      });
    }
  }
);

// Create a setup intent session to add a new payment method
router.post(
  "/setup-intent",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured. Please add STRIPE_SECRET_KEY to your environment.",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const user = req.user!;
      const customerId = await getOrCreateStripeCustomer(user.id, user.email);

      // Create a Checkout Session in setup mode
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: "setup",
        payment_method_types: ["card"],
        success_url: `${process.env.FRONTEND_URL}/billing?setup_success=true`,
        cancel_url: `${process.env.FRONTEND_URL}/billing?canceled=true`,
      });

      res.json({
        success: true,
        message: "Setup session created successfully",
        data: { url: session.url },
      });
    } catch (error) {
      console.error("Setup intent error:", error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : "Failed to create setup session",
        error: "SETUP_INTENT_ERROR",
      });
    }
  }
);

// Get all payment methods for the authenticated user
router.get(
  "/methods",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const user = req.user!;

      // Get user's Stripe customer ID
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .single();

      if (!profile?.stripe_customer_id) {
        res.json({
          success: true,
          message: "No payment methods found",
          data: { paymentMethods: [] },
        });
        return;
      }

      // Get payment methods from Stripe
      const stripePaymentMethods = await stripe.paymentMethods.list({
        customer: profile.stripe_customer_id,
        type: "card",
      });

      // Get customer to check default payment method
      const customer = await stripe.customers.retrieve(profile.stripe_customer_id);
      const defaultPaymentMethodId =
        typeof customer !== "string" && !customer.deleted
          ? customer.invoice_settings?.default_payment_method
          : null;

      // Sync with local database and format response
      const paymentMethods = await Promise.all(
        stripePaymentMethods.data.map(async (pm) => {
          const isDefault = pm.id === defaultPaymentMethodId;

          // Upsert to local database for faster lookups
          await supabaseAdmin
            .from("payment_methods")
            .upsert(
              {
                user_id: user.id,
                stripe_payment_method_id: pm.id,
                card_brand: pm.card?.brand || null,
                card_last_four: pm.card?.last4 || null,
                card_exp_month: pm.card?.exp_month || null,
                card_exp_year: pm.card?.exp_year || null,
                is_default: isDefault,
              },
              { onConflict: "stripe_payment_method_id" }
            );

          return {
            id: pm.id,
            brand: pm.card?.brand || "unknown",
            last4: pm.card?.last4 || "****",
            expMonth: pm.card?.exp_month || 0,
            expYear: pm.card?.exp_year || 0,
            isDefault,
          };
        })
      );

      res.json({
        success: true,
        message: "Payment methods retrieved successfully",
        data: { paymentMethods },
      });
    } catch (error) {
      console.error("Get payment methods error:", error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : "Failed to get payment methods",
        error: "GET_METHODS_ERROR",
      });
    }
  }
);

// Set a payment method as default
router.put(
  "/methods/:paymentMethodId/default",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const user = req.user!;
      const { paymentMethodId } = req.params;

      // Get user's Stripe customer ID
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .single();

      if (!profile?.stripe_customer_id) {
        res.status(400).json({
          success: false,
          message: "No Stripe customer found",
          error: "NO_CUSTOMER",
        });
        return;
      }

      // Update default payment method in Stripe
      await stripe.customers.update(profile.stripe_customer_id, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });

      // Update local database
      await supabaseAdmin
        .from("payment_methods")
        .update({ is_default: false })
        .eq("user_id", user.id);

      await supabaseAdmin
        .from("payment_methods")
        .update({ is_default: true })
        .eq("stripe_payment_method_id", paymentMethodId)
        .eq("user_id", user.id);

      res.json({
        success: true,
        message: "Default payment method updated",
      });
    } catch (error) {
      console.error("Set default payment method error:", error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : "Failed to set default payment method",
        error: "SET_DEFAULT_ERROR",
      });
    }
  }
);

// Delete a payment method
router.delete(
  "/methods/:paymentMethodId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const user = req.user!;
      const { paymentMethodId } = req.params;

      // Verify the payment method belongs to the user
      const { data: paymentMethod } = await supabaseAdmin
        .from("payment_methods")
        .select("*")
        .eq("stripe_payment_method_id", paymentMethodId)
        .eq("user_id", user.id)
        .single();

      if (!paymentMethod) {
        res.status(404).json({
          success: false,
          message: "Payment method not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Detach from Stripe
      await stripe.paymentMethods.detach(paymentMethodId);

      // Delete from local database
      await supabaseAdmin
        .from("payment_methods")
        .delete()
        .eq("stripe_payment_method_id", paymentMethodId)
        .eq("user_id", user.id);

      res.json({
        success: true,
        message: "Payment method removed",
      });
    } catch (error) {
      console.error("Delete payment method error:", error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : "Failed to delete payment method",
        error: "DELETE_ERROR",
      });
    }
  }
);

// Get payment history (charges and invoices)
router.get(
  "/history",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!stripe) {
        res.status(503).json({
          success: false,
          message: "Stripe is not configured",
          error: "STRIPE_NOT_CONFIGURED",
        });
        return;
      }

      const user = req.user!;

      // Get user's Stripe customer ID
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .single();

      if (!profile?.stripe_customer_id) {
        res.json({
          success: true,
          message: "No payment history found",
          data: { payments: [] },
        });
        return;
      }

      // Get charges from Stripe
      const charges = await stripe.charges.list({
        customer: profile.stripe_customer_id,
        limit: 100,
      });

      // Get invoices from Stripe
      const invoices = await stripe.invoices.list({
        customer: profile.stripe_customer_id,
        limit: 100,
      });

      // Combine and format payments
      const chargePayments = charges.data.map((charge) => ({
        id: charge.id,
        date: new Date(charge.created * 1000).toISOString(),
        description: charge.description || "Payment",
        amount: charge.amount,
        currency: charge.currency,
        status: charge.refunded
          ? ("refunded" as const)
          : charge.status === "succeeded"
          ? ("succeeded" as const)
          : charge.status === "pending"
          ? ("pending" as const)
          : ("failed" as const),
        receiptUrl: charge.receipt_url,
        invoicePdf: null,
      }));

      const invoicePayments = invoices.data
        .filter((inv) => inv.status === "paid")
        .map((invoice) => ({
          id: invoice.id,
          date: new Date((invoice.created || 0) * 1000).toISOString(),
          description: invoice.description || `Invoice ${invoice.number || ""}`,
          amount: invoice.amount_paid || 0,
          currency: invoice.currency,
          status: "succeeded" as const,
          receiptUrl: invoice.hosted_invoice_url,
          invoicePdf: invoice.invoice_pdf,
        }));

      // Merge and sort by date (newest first)
      const allPayments = [...chargePayments, ...invoicePayments]
        .filter(
          (payment, index, self) =>
            index === self.findIndex((p) => p.id === payment.id)
        )
        .sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );

      res.json({
        success: true,
        message: "Payment history retrieved successfully",
        data: { payments: allPayments },
      });
    } catch (error) {
      console.error("Get payment history error:", error);
      res.status(500).json({
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to get payment history",
        error: "HISTORY_ERROR",
      });
    }
  }
);

export default router;

