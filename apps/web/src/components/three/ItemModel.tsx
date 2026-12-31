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
  state?: "idle" | "active";
}

export function ItemModel({ type, ...rest }: ItemModelProps) {
  switch (type) {
    case "beer":
      return <BeerItem scale={0.8} {...rest} />;
    case "burner_phone":
      return <BurnerPhoneItem scale={0.8} {...rest} />;
    case "cigarettes":
      return <CigaretteItem scale={0.8} {...rest} />;
    case "hand_saw":
      return <HandsawItem scale={0.7} {...rest} />;
    case "inverter":
      return <InverterItem scale={0.7} {...rest} />;
    case "jammer":
      return <JammerItem scale={0.9} {...rest} />;
    case "remote":
      return <RemoteItem scale={0.9} {...rest} />;
    case "adrenaline":
      return <AdrenalineItem scale={0.7} {...rest} />;
    case "magnifying_glass":
      return <GlassItem scale={0.8} {...rest} />;
    default:
      // handcuffs, expired_medicine — multiplayer'da yo'q
      return null;
  }
}
