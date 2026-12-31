import { Breed, Species } from "@/lib/models";

type Size = "tiny" | "small" | "medium" | "large" | "giant" | null;
interface Kind { slug: string; name: { en: string; fr: string; nl: string }; breeds: Partial<Record<Exclude<Size, null> | "any", string[]>> }

/** What people can search for and advertise. Add a line here and it appears after the next publication. */
const CATALOGUE: Kind[] = [
  { slug: "dogs", name: { en: "Dogs", fr: "Chiens", nl: "Honden" }, breeds: {
    tiny: ["Chihuahua", "Maltese", "Pomeranian", "Yorkshire Terrier"],
    small: ["Bichon Frise", "Cavalier King Charles Spaniel", "Dachshund", "French Bulldog", "Jack Russell Terrier", "Shih Tzu", "Welsh Corgi", "West Highland White Terrier"],
    medium: ["Australian Shepherd", "Beagle", "Border Collie", "Cocker Spaniel", "English Bulldog", "Siberian Husky", "Whippet"],
    large: ["Belgian Malinois", "Belgian Tervuren", "Bouvier des Flandres", "Boxer", "German Shepherd", "Golden Retriever", "Labrador Retriever", "Rottweiler", "Weimaraner"],
    giant: ["Bernese Mountain Dog", "Great Dane", "Leonberger", "Newfoundland", "Saint Bernard"], any: ["Mixed Breed Dog"] } },
  { slug: "cats", name: { en: "Cats", fr: "Chats", nl: "Katten" }, breeds: { any: [
    "Abyssinian", "Bengal", "Birman", "British Shorthair", "European Shorthair", "Maine Coon", "Norwegian Forest Cat", "Persian", "Ragdoll", "Russian Blue", "Siamese", "Siberian Cat", "Sphynx", "Mixed Breed Cat"] } },
  { slug: "rabbits", name: { en: "Rabbits", fr: "Lapins", nl: "Konijnen" }, breeds: { any: ["Dutch Rabbit", "Flemish Giant", "Holland Lop", "Lionhead Rabbit", "Mixed Breed Rabbit", "Netherland Dwarf"] } },
  { slug: "birds", name: { en: "Birds", fr: "Oiseaux", nl: "Vogels" }, breeds: { any: ["Budgerigar", "Canary", "Cockatiel", "Lovebird", "Zebra Finch"] } },
  { slug: "horses", name: { en: "Horses", fr: "Chevaux", nl: "Paarden" }, breeds: { any: ["Arabian Horse", "Belgian Draft", "Belgian Warmblood", "Friesian", "Haflinger", "KWPN", "Shetland Pony"] } },
  { slug: "exotic", name: { en: "Exotic", fr: "Exotiques", nl: "Exotisch" }, breeds: {} },
];

const slugOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Adds what is missing. Existing entries keep their id, so listings never lose their breed. */
export async function ensureCatalogue(): Promise<void> {
  const knownBreeds = new Set((await Breed.find().select("slug").lean()).map((breed) => breed.slug));
  for (const { slug, name, breeds } of CATALOGUE) {
    const species = (await Species.findOne({ slug }).lean()) ?? (await Species.create({ slug, name }));
    for (const [size, names] of Object.entries(breeds)) {
      for (const breed of names.filter((entry) => !knownBreeds.has(slugOf(entry)))) {
        await Breed.create({ species_id: species._id, slug: slugOf(breed), name: { en: breed, fr: breed, nl: breed }, size: size === "any" ? null : size });
      }
    }
  }
}
