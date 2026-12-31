"use client";

import * as React from "react";
import { Calendar, dateFnsLocalizer, Views } from "react-big-calendar";
import {
  format,
  parse,
  startOfWeek,
  getDay,
  addHours,
  isBefore,
  startOfDay,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
} from "date-fns";
import { enUS } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";

import "react-big-calendar/lib/css/react-big-calendar.css";
import "./post-calendar.css";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getChannelIcon } from "@/constants/channels";
import { PostType } from "@/types/post.type";

const locales = { "en-US": enUS };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

interface PostCalendarProps {
  posts: PostType[];
  isPending: boolean;
  currentDate: Date;
  view: "month" | "week";
  onViewChange: (view: string) => void;
  onDateChange: (date: Date) => void;
  onPostClick: (post: PostType) => void;
  onCreatePost: (date: Date) => void;
  rightActions?: React.ReactNode;
}

export function PostCalendar({
  posts,
  isPending,
  currentDate,
  view,
  onViewChange,
  onDateChange,
  onPostClick,
  onCreatePost,
  rightActions,
}: PostCalendarProps) {
  const events = React.useMemo(
    () =>
      isPending
        ? []
        : posts.map((p) => ({
            ...p,
            title: p.content,
            start: new Date(p.scheduled_at),
            end: addHours(new Date(p.scheduled_at), 1),
          })),
    [posts, isPending]
  );

  const formats = React.useMemo(
    () => ({
      weekdayFormat: (
        date: Date,
        culture?: string,
        loc?: { format: (d: Date, fmt: string, culture?: string) => string }
      ) => loc?.format(date, "EEE", culture) ?? format(date, "EEE"),
      dayFormat: (
        date: Date,
        culture?: string,
        loc?: { format: (d: Date, fmt: string, culture?: string) => string }
      ) => loc?.format(date, "EEE d", culture) ?? format(date, "EEE d"),
    }),
    []
  );

  const isWeekView = view === "week";

  const handleNavigate = (action: "PREV" | "NEXT" | "TODAY") => {
    if (action === "TODAY") {
      onDateChange(new Date());
      return;
    }
    if (isWeekView) {
      onDateChange(action === "NEXT" ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1));
    } else {
      onDateChange(action === "NEXT" ? addMonths(currentDate, 1) : subMonths(currentDate, 1));
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Responsive Toolbar Outside Scroll Wrapper */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-card overflow-hidden">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-none border-r border-border"
              onClick={() => handleNavigate("PREV")}
              aria-label="Previous"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-none px-3 text-xs font-medium"
              onClick={() => handleNavigate("TODAY")}
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-none border-l border-border"
              onClick={() => handleNavigate("NEXT")}
              aria-label="Next"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <h3 className="text-sm sm:text-base font-semibold tracking-tight text-foreground px-1">
            {format(currentDate, "MMMM yyyy")}
          </h3>

          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 ml-auto sm:ml-1">
            {(["month", "week"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onViewChange(mode)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-all",
                  view === mode
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">{rightActions}</div>
      </div>

      {/* Horizontally Scrollable Calendar Grid on Mobile */}
      <div className="overflow-x-auto scrollbar-thin -mx-3 px-3 sm:mx-0 sm:px-0">
        <div className="h-[680px] min-w-[680px] sm:min-w-0">
          <Calendar
            localizer={localizer}
            events={events}
            date={currentDate}
            formats={formats}
            toolbar={false}
            step={isWeekView ? 30 : 60}
            timeslots={isWeekView ? 2 : 10}
            min={new Date(2026, 0, 1, 0, 0)}
            max={new Date(2026, 0, 1, 22, 0)}
            onNavigate={onDateChange}
            view={view === "month" ? Views.MONTH : Views.WEEK}
            onView={(v) => onViewChange(v === Views.MONTH ? "month" : "week")}
            onSelectEvent={(event) => onPostClick(event as PostType)}
            popup
            slotPropGetter={(date) => {
              const isPastSlot = isBefore(date, new Date());
              return isPastSlot
                ? {
                    className: "rbc-time-slot-disabled",
                    style: { pointerEvents: "none" },
                  }
                : {};
            }}
            dayPropGetter={(date: Date) => {
              const isPastDate = isBefore(date, startOfDay(new Date()));
              return {
                className: isPastDate ? "rbc-past-day" : "",
              };
            }}
            components={{
              event: ({ event }) => {
                const postEvent = event as PostType & { title?: string };
                const channel = postEvent.user_channels?.channel_types;
                const Icon = getChannelIcon(channel?.type || undefined);
                const color = channel?.color || "#4f46e5";
                return (
                  <div
                    className="flex items-center gap-1.5 rounded-md border border-border/70 bg-background px-1.5 py-1 shadow-xs transition-colors hover:border-foreground/30 cursor-pointer overflow-hidden"
                    style={{ borderLeft: `3px solid ${color}` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPostClick(postEvent);
                    }}
                  >
                    {Icon && (
                      <HugeiconsIcon
                        icon={Icon}
                        className="shrink-0 text-white! size-3.5! p-0.5 rounded"
                        style={{ background: color }}
                      />
                    )}
                    <span className="text-[11px] font-medium truncate flex-1 text-foreground">
                      {postEvent?.title}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                      {format(new Date(postEvent.scheduled_at), "h:mm")}
                    </span>
                  </div>
                );
              },
              month: {
                dateHeader: ({ label, date: cellDate }: { label: string; date: Date }) => {
                  const isCellToday =
                    format(cellDate, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd");
                  const isPastDate = isBefore(cellDate, startOfDay(new Date()));
                  return (
                    <>
                      <div className="group flex items-center justify-between w-full mb-1">
                        <span
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium font-mono",
                            isCellToday
                              ? "bg-primary text-primary-foreground font-semibold"
                              : isPastDate
                                ? "text-muted-foreground"
                                : "text-foreground"
                          )}
                        >
                          {label}
                        </span>
                        {!isPastDate && !isPending && (
                          <button
                            type="button"
                            aria-label="Add post on this date"
                            className="flex size-5 items-center justify-center rounded-md border border-border bg-background text-muted-foreground opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCreatePost(cellDate);
                            }}
                          >
                            <Plus className="size-3" />
                          </button>
                        )}
                      </div>
                      {isPending && <Skeleton className="h-6 w-full my-2 rounded-md" />}
                    </>
                  );
                },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
