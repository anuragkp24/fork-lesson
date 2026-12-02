// A district's display name. The app only stores the sharing domain (the part of
// the email after the "@"), so known districts are named here. Anything else
// falls back to "My district" until a real district name is stored.
const DISTRICT_NAMES: Record<string, string> = {
  "gedu.demo.edstitch.com": "Quillmont District",
};

export function districtName(domain: string | null | undefined): string {
  return (domain && DISTRICT_NAMES[domain.toLowerCase()]) || "My district";
}
