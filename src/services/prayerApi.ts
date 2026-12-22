import axios from "axios";
import { PRAYER_SLOTS, PrayerTime, toApiCountry } from "@/lib/prayer";

export const getPrayers = async ({
  date,
  city,
  country,
}: {
  /** DD-MM-YYYY */
  date: string;
  city: string;
  country: string;
}): Promise<{ times: PrayerTime[]; timezone?: string }> => {
  const { data } = await axios.get(
    `https://api.aladhan.com/v1/timingsByCity/${date}`,
    { params: { city, country: toApiCountry(country) } },
  );
  const { timings, meta } = data.data;
  return {
    // Some locations add a suffix, e.g. "05:14 (EET)".
    times: PRAYER_SLOTS.map((name) => ({
      name,
      time: String(timings[name]).slice(0, 5),
    })),
    timezone: meta?.timezone,
  };
};
