"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toApiCountry } from "@/lib/prayer";
import { SettingsType } from "@/types/user";
import { normalizeSearch } from "@/utils/search";

type Location = SettingsType["location"];
type Country = { iso2: string; iso3: string; country: string; cities: string[] };

const MAX_RESULTS = 60;
/** What people call these countries, next to their official names. */
const NICKNAMES: Record<string, string> = {
  GBR: "بريطانيا انجلترا",
  USA: "امريكا",
};

const arabicName = (code: string) => {
  try {
    return (
      new Intl.DisplayNames(["ar"], { type: "region" }).of(toApiCountry(code)) ??
      code
    );
  } catch {
    return code;
  }
};

const LocationDialog = ({
  onPick,
  onClose,
}: {
  onPick: (location: Location) => void;
  onClose: () => void;
}) => {
  const [countries, setCountries] = useState<Country[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [country, setCountry] = useState<Country | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    // Over a megabyte, so it is only fetched when this opens.
    import("@/data/countries.json")
      .then((data) => setCountries(data.default as Country[]))
      .catch(() => setFailed(true));
  }, []);

  const options = useMemo(() => {
    const wanted = normalizeSearch(query);
    const all = country
      ? country.cities.map((city) => ({ key: city, label: city, search: city }))
      : (countries ?? []).map((item) => {
          const label = arabicName(item.iso3);
          return {
            key: item.iso3,
            label,
            search: `${label} ${item.country} ${NICKNAMES[item.iso3] ?? ""}`,
          };
        });
    return all
      .filter(({ search }) => normalizeSearch(search).includes(wanted))
      .slice(0, MAX_RESULTS);
  }, [countries, country, query]);

  const pick = (key: string) => {
    if (country) {
      onPick({ country: country.iso3, city: key });
      onClose();
      return;
    }
    setCountry(countries?.find(({ iso3 }) => iso3 === key) ?? null);
    setQuery("");
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="h-[80dvh] max-w-md">
        <DialogHeader
          title={country ? `فين في ${arabicName(country.iso3)}؟` : "انت في أنهي بلد؟"}
        />
        <div className="space-y-2 border-b-[1.5px] p-4">
          <Input
            key={country?.iso3}
            autoFocus
            dir="auto"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={country ? "دوّر على مدينتك" : "دوّر على بلدك"}
            aria-label="بحث"
            />
          <DialogDescription className="text-sm text-muted-foreground">
            {country
              ? "أسامي المدن مكتوبة بالإنجليزي، زي Alexandria"
              : "بنستخدم المكان ده في مواقيت الصلاة بس"}
          </DialogDescription>
          {country && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setCountry(null);
                setQuery("");
              }}
            >
              غيّر البلد
            </Button>
          )}
        </div>
        <ul className="scrollbar-slim flex-1 overflow-y-auto p-2">
          {!countries && (
            <li className="p-3 text-muted-foreground">
              {failed ? "القائمة ما اتحملتش. اقفل وجرّب تاني" : "ثانية واحدة"}
            </li>
          )}
          {options.map(({ key, label }) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => pick(key)}
                className="min-h-11 w-full rounded-sm px-3 text-start hover:bg-muted"
              >
                <bdi>{label}</bdi>
              </button>
            </li>
          ))}
          {countries && options.length === 0 && (
            <li className="p-3 text-muted-foreground">ملقناش حاجة بالاسم ده</li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
};

const LocationField = ({
  location,
  onChange,
}: {
  location: Location;
  onChange: (location: Location) => void;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-16 w-full items-center justify-between gap-4 text-start hover:bg-muted"
      >
        <span className="font-semibold">مكانك</span>
        <span className="flex items-center gap-2 text-muted-foreground">
          <span>
            <bdi>{location.city}</bdi>، {arabicName(location.country)}
          </span>
          <ChevronLeft size={18}  />
        </span>
      </button>
      {open && (
        <LocationDialog onPick={onChange} onClose={() => setOpen(false)} />
      )}
    </div>
  );
};

export default LocationField;
