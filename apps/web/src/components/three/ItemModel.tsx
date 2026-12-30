import type { ItemType } from "@buckshot/types";
import { AdrenalineItem } from "./items/AdrenalineItem";
import { BeerItem } from "./items/BeerItem";
import { BurnerPhoneItem } from "./items/BurnerPhoneItem";
import { CigaretteItem } from "./items/CigaretteItem";
import { GlassItem } from "./items/GlassItem";
import { HandsawItem } from "./items/HandsawItem";
import { InverterItem } from "./items/InverterItem";
import { JammerItem } from "./items/JammerItem";
import { RemoteItem } from "./items/RemoteItem";

export interface ItemModelProps {
  type: ItemType;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function ItemModel({ type, ...rest }: ItemModelProps) {
  switch (type) {
    case "beer":
      return <BeerItem {...rest} />;
    case "burner_phone":
      return <BurnerPhoneItem {...rest} />;
    case "cigarettes":
      return <CigaretteItem {...rest} />;
    case "hand_saw":
      return <HandsawItem {...rest} />;
    case "inverter":
      return <InverterItem {...rest} />;
    case "jammer":
      return <JammerItem {...rest} />;
    case "remote":
      return <RemoteItem {...rest} />;
    case "adrenaline":
      return <AdrenalineItem {...rest} />;
    case "magnifying_glass":
      return <GlassItem {...rest} />;
    default:
      // handcuffs, expired_medicine — multiplayer'da yo'q
      return null;
  }
}
