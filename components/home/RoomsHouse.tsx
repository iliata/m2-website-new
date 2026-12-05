/**
 * „Влезте в стаята“ — секцията на началната: заглавието от макета и къщата (components/house3d/HouseBlock).
 * Къщата е 3D (Фаза 5); снимката с точките от макета остава като резервен вариант — без WebGL, на слабо
 * устройство или с пестене на данни (DECISIONS grill-me Фаза 5 №2, 7).
 */
import { HouseBlock } from "@/components/house3d/HouseBlock";
import { roomsBlock } from "@/content/home";

export function RoomsHouse() {
  return (
    <section id="pomeshtenia" data-reveal className="wrap mt-section scroll-mt-8">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h2 className="h2">
          {roomsBlock.title[0]}
          <br />
          {roomsBlock.title[1]}
        </h2>
        <p className="max-w-measure-sm text-fg-secondary">{roomsBlock.text}</p>
      </div>
      <HouseBlock mode="section" />
    </section>
  );
}
