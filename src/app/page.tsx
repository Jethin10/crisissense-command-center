import { CommandCenter } from "@/components/CommandCenter";
import { LocaleProvider } from "@/components/common/LocaleProvider";

export default function HomePage() {
  return (
    <LocaleProvider>
      <CommandCenter />
    </LocaleProvider>
  );
}
