import { Router, Request, Response } from "express";
import Stripe from "stripe";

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

export default router;

