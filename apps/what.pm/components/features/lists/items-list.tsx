import type { CSSProperties } from "react";
import MediaChart from "@nienke/ui/media-chart";
import PageHeader from "@nienke/ui/page-header";
import Panel from "@nienke/ui/panel";
import { SERIES } from "@nienke/ui/series";
import { CategoryList } from "@/components/features/lists/category-list";
import { getItemsForYear } from "@/utils/data/items";
import { isCounted } from "@/types/shared";
import { hasMonthlyData, summarizeYear } from "@/utils/data/summary";
import { CATEGORY_CONFIG } from "@/utils/constants/app";
import { TypeBreakdown } from "@/components/features/lists/type-breakdown";
import {
  hasTimeSpent,
  TimeSpent,
} from "@/components/features/lists/time-spent";
import { timeSpent } from "@/utils/data/patterns";
import { renderTime, thisYear } from "@/utils/server/clock";

export default async function ItemsList({ year }: { year: number }) {
  const itemsResult = await getItemsForYear(year);
  // Thrown, not shown, so ISR keeps the last good page instead of the error
  if (!itemsResult.success) throw new Error(itemsResult.error);

  const validatedItems = itemsResult.data;
  const counted = validatedItems.filter(isCounted);
  const isCurrentYear = year === (await thisYear());
  // A year that's over needs no clock, so its page isn't refreshed for one
  const now = isCurrentYear
    ? new Date(await renderTime())
    : new Date(Date.UTC(year + 1, 0, 1));
  const summary = summarizeYear(counted, year);
  const byMonth = hasMonthlyData(counted, year);
  const spent = timeSpent(counted);
  const types = SERIES.filter(({ key }) => summary.counts[key] > 0).length;
  const chart = byMonth ? "month" : types > 1 ? "type" : null;

  const categoryData = CATEGORY_CONFIG.map(({ title, type }) => ({
    title,
    type,
    items: validatedItems.filter((item) => item.itemtype === type),
  }));

  return (
    <>
      <PageHeader
        eyebrow={`${counted.length} logged`}
        intro={
          isCurrentYear
            ? "What I’ve read and watched so far this year."
            : `What I read and watched in ${year}.`
        }
      >
        {year}
      </PageHeader>

      {counted.length > 0 && (chart || hasTimeSpent(spent)) && (
        <Panel
          id="year-chart-heading"
          title={
            chart === "month"
              ? "Month by month"
              : chart === "type"
                ? "By type"
                : "Time spent"
          }
          className="rise"
          style={{ "--delay": "240ms" } as CSSProperties}
        >
          {chart === "month" && <MediaChart summary={summary} now={now} />}
          {chart === "type" && <TypeBreakdown counts={summary.counts} />}
          <TimeSpent spent={spent} divided={chart !== null} />
        </Panel>
      )}

      <div className="mt-20 grid grid-cols-1 gap-16 sm:mt-28 lg:grid-cols-3 lg:gap-10">
        {categoryData.map(({ title, type, items }) => (
          <CategoryList key={type} categoryTitle={title} items={items} />
        ))}
      </div>
    </>
  );
}
