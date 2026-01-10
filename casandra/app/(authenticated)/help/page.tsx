"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ChevronRight } from "lucide-react";
import { PageHeader, MainPanel } from "@/components/dashboard";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/motion-primitives/accordion";

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const faqItems: FAQItem[] = [
  {
    id: "getting-started",
    question: "How do I create my first study?",
    answer: "To create a study, click the 'New study' button in the sidebar. First, you'll need to have at least one product set up. Select the product you want to associate with the study, and you'll be taken to the study editor where you can add tasks, questions, and configure your study settings.",
  },
  {
    id: "products",
    question: "What is a product and why do I need one?",
    answer: "Products represent your apps, websites, or services that you're testing. Each study is associated with a product, which helps you organize your research and track insights across multiple studies. You can manage products from the 'New study' dropdown by clicking 'Add product'.",
  },
  {
    id: "participants",
    question: "How do I add and manage participants?",
    answer: "Navigate to the Participants page from the sidebar. You can add participants individually or organize them into groups for easier management. Participants can be assigned to specific products, given roles, and tracked across multiple studies.",
  },
  {
    id: "task-flow",
    question: "How does the task flow editor work?",
    answer: "The task flow editor lets you build your study step by step. Add different types of tasks: questionnaires for gathering feedback, media tasks for image/video reviews, or prototype tasks for testing Figma designs. Drag to reorder tasks, and each task can have multiple questions.",
  },
  {
    id: "responses",
    question: "Where can I view study responses?",
    answer: "Open any study and navigate to the Responses tab. You'll see all participant responses in a table format. Click on any response to view detailed answers. You can also see response analytics in the Overview tab, including completion rates and average completion time.",
  },
  {
    id: "rewards",
    question: "How do rewards work?",
    answer: "When setting up a study, you can configure rewards in the Overview tab. Choose between cash rewards, gift cards from vendor partners, or no reward. Rewards are tracked per study and can be managed through the Payments page.",
  },
  {
    id: "sharing",
    question: "How do I share a study with participants?",
    answer: "Once your study is ready, change its status to 'Active' in the Overview tab. You can then copy the study link and share it with participants. You can target specific participant groups or open it to anyone with the link.",
  },
  {
    id: "trash",
    question: "What happens when I delete a study?",
    answer: "Deleted studies are moved to the Trash, where they remain for 30 days before being permanently deleted. You can restore a study from the Trash at any time during this period, or permanently delete it immediately if needed.",
  },
  {
    id: "keyboard",
    question: "Are there keyboard shortcuts?",
    answer: "Yes! Press ⌘K (or Ctrl+K on Windows) to open the global search and quickly find studies, participants, or products. More keyboard shortcuts will be added in future updates.",
  },
  {
    id: "support",
    question: "How do I get help or report issues?",
    answer: "For support, you can reach out to our team via the contact information in your account settings. We're constantly improving Casandra based on user feedback, so don't hesitate to share your suggestions.",
  },
];

export default function HelpPage() {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!hasAnimated.current && contentRef.current) {
      hasAnimated.current = true;
      
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          ease: "power3.out",
        }
      );
    }
  }, []);

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Help" />
      <MainPanel>
        <div ref={contentRef} className="max-w-2xl mx-auto py-4">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Frequently Asked Questions</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Find answers to common questions about using Casandra.
            </p>
          </div>

          <Accordion
            className="flex w-full flex-col"
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            variants={{
              expanded: {
                opacity: 1,
                scale: 1,
              },
              collapsed: {
                opacity: 0,
                scale: 0.95,
              },
            }}
          >
            {faqItems.map((item) => (
              <AccordionItem 
                key={item.id} 
                value={item.id} 
                className="border-b-[0.5px] border-border py-3"
              >
                <AccordionTrigger className="w-full py-0.5 text-left cursor-pointer">
                  <div className="flex items-center">
                    <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-data-[expanded]:rotate-90 shrink-0" />
                    <div className="ml-2 text-sm font-medium text-foreground">
                      {item.question}
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="origin-left">
                  <p className="pl-6 pr-2 pt-2 text-sm text-muted-foreground leading-relaxed">
                    {item.answer}
                  </p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="mt-10 p-4 rounded-lg bg-muted/50 border-[0.5px] border-border">
            <h3 className="text-sm font-medium">Still have questions?</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Can&apos;t find what you&apos;re looking for? Reach out to our support team for assistance.
            </p>
          </div>
        </div>
      </MainPanel>
    </div>
  );
}

