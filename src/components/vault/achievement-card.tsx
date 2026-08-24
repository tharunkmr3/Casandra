"use client";

import { useState } from "react";
import { Check, Pencil, Sparkles, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { StrengthRing } from "@/components/vault/strength";
import { compileBulletText, evidenceStrength, missingDimensions } from "@/lib/engine/compose";
import { updateAchievement, deleteAchievement } from "@/app/(app)/vault/actions";
import type { Achievement } from "@/lib/types";

/**
 * The career editor.
 *
 * Instead of "improve this bullet with AI", the card names the exact dimension
 * the claim is missing and asks for it. Each answer is stored as a structured
 * field, which is what lets the engine recompile the line for any target.
 */

const OWNERSHIP_LABELS: Record<string, string> = {
  led: "I led it",
  co_led: "I co-led it",
  contributed: "I contributed",
  supported: "I supported",
};

export function AchievementCard({ achievement }: { achievement: Achievement }) {
  const [editing, setEditing] = useState(false);
  const strength = evidenceStrength(achievement);
  const gaps = missingDimensions(achievement);
  const preview = compileBulletText(achievement, 195);

  if (editing) {
    return (
      <li className="rounded-card border border-accent bg-paper p-5 shadow-card ring-4 ring-accent/10">
        <form
          action={async (fd) => {
            await updateAchievement(fd);
            setEditing(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="id" value={achievement.id} />

          <Field label="What did you do?">
            <Input name="headline" defaultValue={achievement.headline} required />
          </Field>

          <Field
            label="The story behind it"
            hint="Shown only on the interactive share link, never on the PDF."
          >
            <Textarea name="detail" rows={3} defaultValue={achievement.detail} />
          </Field>

          <div className="rounded-well border border-line bg-sunken p-4">
            <div className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold text-ink">
              <Sparkles className="size-3.5 text-accent" />
              What changed
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Measure" className="col-span-2 sm:col-span-2">
                <Input
                  name="metric_label"
                  placeholder="Conversion"
                  defaultValue={achievement.metric_label ?? ""}
                />
              </Field>
              <Field label="Value">
                <Input
                  name="metric_value"
                  inputMode="decimal"
                  placeholder="31"
                  defaultValue={achievement.metric_value ?? ""}
                />
              </Field>
              <Field label="Unit">
                <Input
                  name="metric_unit"
                  placeholder="%"
                  defaultValue={achievement.metric_unit ?? ""}
                />
              </Field>
              <Field label="Direction" className="col-span-2">
                <Select
                  name="metric_direction"
                  defaultValue={achievement.metric_direction ?? "increase"}
                >
                  <option value="increase">Went up</option>
                  <option value="decrease">Went down</option>
                  <option value="absolute">Absolute figure</option>
                </Select>
              </Field>
              <Field label="From → to" className="col-span-2">
                <Input
                  name="metric_baseline"
                  placeholder="from 38% to 69%"
                  defaultValue={achievement.metric_baseline ?? ""}
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Who it affected">
              <Input
                name="users_affected"
                placeholder="4.1M participants"
                defaultValue={achievement.users_affected ?? ""}
              />
            </Field>
            <Field label="Over what period">
              <Input
                name="timeframe"
                placeholder="over three quarters"
                defaultValue={achievement.timeframe ?? ""}
              />
            </Field>
            <Field label="Your ownership">
              <Select name="ownership" defaultValue={achievement.ownership}>
                {Object.entries(OWNERSHIP_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Team size">
              <Input
                name="team_size"
                inputMode="numeric"
                placeholder="9"
                defaultValue={achievement.team_size ?? ""}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Domain tags" hint="Comma separated">
              <Input name="tags" defaultValue={achievement.tags.join(", ")} />
            </Field>
            <Field label="Skills demonstrated" hint="Comma separated">
              <Input name="skills" defaultValue={achievement.skills.join(", ")} />
            </Field>
          </div>

          <div className="flex items-center gap-2 border-t border-line pt-4">
            <Button type="submit" size="sm">
              <Check className="size-3.5" />
              Save
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <span className="ml-auto" />
            <Button
              type="submit"
              formAction={deleteAchievement}
              variant="danger"
              size="sm"
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="group rounded-card border border-line bg-paper p-4 shadow-card transition-shadow hover:shadow-lift">
      <div className="flex items-start gap-3.5">
        <StrengthRing value={strength} />

        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-[1.5] text-ink">{preview}</p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge variant={achievement.ownership === "led" ? "accent" : "neutral"}>
              {OWNERSHIP_LABELS[achievement.ownership]}
            </Badge>
            {achievement.tags.slice(0, 3).map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>

          {gaps.length ? (
            <QuickFill achievement={achievement} gaps={gaps.slice(0, 3)} />
          ) : (
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] text-positive">
              <Check className="size-3.5" />
              Fully evidenced — nothing left to prove here.
            </p>
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setEditing(true)}
          aria-label="Edit achievement"
          className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Pencil className="size-3.5" />
        </Button>
      </div>
    </li>
  );
}

/** Inline single-question fills for the highest-value missing dimensions. */
function QuickFill({
  achievement,
  gaps,
}: {
  achievement: Achievement;
  gaps: { key: string; question: string; worth: number }[];
}) {
  const [active, setActive] = useState<string | null>(null);

  const placeholder: Record<string, string> = {
    metric: "31",
    users_affected: "4.1M participants",
    metric_baseline: "from 38% to 69%",
    team_size: "9",
    timeframe: "over three quarters",
    tags: "fintech, onboarding",
  };

  return (
    <div className="mt-2.5">
      {active ? (
        <form
          action={async (fd) => {
            await updateAchievement(fd);
            setActive(null);
          }}
          className="flex items-end gap-2"
        >
          <input type="hidden" name="id" value={achievement.id} />

          <Field
            label={gaps.find((g) => g.key === active)?.question}
            className="flex-1"
          >
            {active === "metric" ? (
              <div className="flex gap-2">
                <Input
                  name="metric_label"
                  placeholder="Conversion"
                  defaultValue={achievement.metric_label ?? ""}
                  className="flex-1"
                />
                <Input
                  name="metric_value"
                  inputMode="decimal"
                  placeholder="31"
                  className="w-20"
                  autoFocus
                />
                <Input name="metric_unit" placeholder="%" className="w-16" />
              </div>
            ) : active === "ownership" ? (
              <Select name="ownership" defaultValue={achievement.ownership} autoFocus>
                {Object.entries(OWNERSHIP_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                name={active}
                autoFocus
                placeholder={placeholder[active] ?? ""}
                defaultValue={
                  (achievement[active as keyof Achievement] as string) ?? ""
                }
              />
            )}
          </Field>

          <Button type="submit" size="sm">
            <Check className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setActive(null)}
            aria-label="Cancel"
          >
            <X className="size-3.5" />
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-faint">Missing:</span>
          {gaps.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setActive(g.key)}
              className="inline-flex items-center gap-1 rounded-pill border border-dashed border-line-strong px-2.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-ink"
            >
              {g.question}
              <span className="tabular text-faint">+{g.worth}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
