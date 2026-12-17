import {
  byMonth,
  isEarlier,
  titleKey,
  type UpcomingBook,
} from "@/utils/data/upcoming";

// The months before this one that have books, which the list needs to offer
// "Earlier" without the books themselves. The ones I marked not interested
// only count once they're shown again
export interface EarlierMonths {
  shown: string[];
  withHidden: string[];
}

export function earlierMonths(
  books: UpcomingBook[],
  today: string,
  hidden: ReadonlySet<string>,
): EarlierMonths {
  const earlier = books.filter((book) => isEarlier(book, today));
  const months = (list: UpcomingBook[]) =>
    byMonth(list).map(({ month }) => month);
  return {
    shown: months(earlier.filter((book) => !hidden.has(titleKey(book.title)))),
    withHidden: months(earlier),
  };
}

// Books from months before this one are left out of the page until asked for,
// since they're folded away and a fair share of what it would send
export const withoutEarlier = (books: UpcomingBook[], today: string) =>
  books.filter((book) => !isEarlier(book, today));

export const onlyEarlier = (books: UpcomingBook[], today: string) =>
  books.filter((book) => isEarlier(book, today));
