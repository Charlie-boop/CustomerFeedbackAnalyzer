import Papa from "papaparse";

/** Realistic demo reviews for a fictional neighborhood café. */
const REVIEWS: [string, number, string][] = [
  ["2026-01-04", 5, "The baristas are so friendly and the oat milk latte was perfect. My new favorite spot for morning coffee."],
  ["2026-01-05", 2, "Waited almost 25 minutes for two drinks. The coffee was fine but the wait time is ridiculous on weekends."],
  ["2026-01-06", 4, "Great croissants, really flaky and buttery. Seating is a bit limited but the staff kept things moving."],
  ["2026-01-08", 1, "The cashier was rude when I asked about my order. Won't be coming back."],
  ["2026-01-09", 5, "Amazng breakfast sandwich and the staff remembered my name. Highly recomend this place!"],
  ["2026-01-10", 3, "Coffee is decent. Prices are a little high for the portion size."],
  ["2026-01-12", 2, "The breakfast sandwich was cold and the bread was stale. Disapointed because I used to love it here."],
  ["2026-01-13", 5, "Love the outdoor seating and the music playlist. Excellent espresso and very friendly staff."],
  ["2026-01-15", 4, "Good coffee and fast wifi, so it works well for remote work. Outlets are hard to find though."],
  ["2026-01-16", 1, "Online order was missing two items and nobody answered the phone. Terrible customer service."],
  ["2026-01-18", 5, "The pastries are delicious and always fresh. The almond croissant is the best in town."],
  ["2026-01-19", 3, "Parking is difficult around here. The cafe itself is nice enough."],
  ["2026-01-20", 2, "Overpriced coffee and the latte was lukewarm. Staff seemed rushed and not very helpful."],
  ["2026-01-22", 4, "Cozy atmosphere and great music. The chai latte was a bit too sweet for me."],
  ["2026-01-23", 5, "Customer service is outstanding. They fixed my wrong order right away with a smile."],
  ["2026-01-24", 1, "Dirty tables and the bathroom was disgusting. Please clean more often."],
  ["2026-01-26", 4, "Friendly staff, tasty muffins, and reasonable prices for the area."],
  ["2026-01-27", 3, "I ordered a cappuccino and a scone. Nothing special, nothing bad."],
  ["2026-01-29", 2, "Wait time was long again and the music was way too loud to have a conversation."],
  ["2026-01-30", 5, "The new seasonal menu is awesom! The maple latte is wonderful and the staff were super helpful."],
  ["2026-02-01", 4, "Clean space, quick service, good espresso. Wish they opened earlier."],
  ["2026-02-02", 1, "Found a hair in my breakfast sandwich. The manager was not helpful at all."],
  ["2026-02-04", 5, "Best coffee in the neighborhood and the baristas really know their stuff."],
  ["2026-02-05", 3, "The wifi kept dropping during my meeting. Coffee was okay."],
  ["2026-02-06", 2, "Prices went up again and the portion size got smaller. Not happy about that."],
  ["2026-02-08", 4, "Lovely outdoor seating when the weather is nice. The croissants sell out early, so go before ten."],
  ["2026-02-09", 5, "Such a pleasent experience. Friendly staff, delicious pastries, and a calm atmosphere."],
  ["2026-02-11", 1, "Horible experience with the online order. Charged twice and still waiting for a refund."],
  ["2026-02-12", 3, "They have oat milk and almond milk options. Seating fills up fast at lunch."],
  ["2026-02-13", 4, "The staff are welcoming and the latte art is beautiful. Parking is the only downside."],
  ["2026-02-15", 2, "The bathroom was out of order and the tables were sticky. The coffee itself was good."],
  ["2026-02-16", 5, "Excelent customer service. The barista recommended a pour over that was fantastic."],
  ["2026-02-18", 3, "Average cafe. The breakfast menu is small but the prices are fair."],
  ["2026-02-19", 1, "The staff ignored us for ten minutes and then said the kitchen was closed. Very unprofessional."],
  ["2026-02-20", 4, "Great spot for studying. Fast wifi, good music, and plenty of seating in the back room."],
  ["2026-02-22", 5, "Their croissants are amazing and the coffee is always consistent. Love this cafe."],
  ["2026-02-23", 2, "Long wait time and my latte was wrong. The staff apologized but it took forever."],
  ["2026-02-25", 4, "Tasty breakfast sandwich and quick service. A little expensive but worth it."],
  ["2026-02-26", 3, "Came in for a quick coffee. It was fine. The music was a bit loud."],
  ["2026-02-28", 5, "The owners clearly care. Friendly staff, clean tables, and the best pastries around."],
  ["2026-03-01", 1, "Cold coffee, rude staff, and a dirty bathroom. Awful."],
  ["2026-03-02", 4, "Good customer service and the seasonal menu has nice options. Seating is cramped at peak hours."],
  ["2026-03-04", 5, "Perfect cappuccino, flaky croissants, and the friendliest baristas. Gr8 place!"],
  ["2026-03-05", 2, "The wifi doesn't work half the time and the prices are too high for what you get."],
  ["2026-03-06", 3, ""],
];

export const SAMPLE_FILE_NAME = "harbor-street-cafe-reviews.csv";

export function sampleCsv(): string {
  return Papa.unparse({
    fields: ["date", "rating", "review_text", "source"],
    data: REVIEWS.map(([date, rating, text], i) => [date, rating, text, i % 3 === 0 ? "Google" : i % 3 === 1 ? "Yelp" : "In-store card"]),
  });
}
