import type Database from "better-sqlite3";
import { randomInt, randomUUID } from "node:crypto";
const people = [
  [
    "Anika",
    "Pune",
    "Usually taking the scenic route. Currently on a mission to find the best roadside chai.",
    "Photography,Hiking,Chai",
  ],
  [
    "Dev",
    "Bengaluru",
    "I make playlists for train rides and pancakes on slow Sundays.",
    "Music,Cooking,Travel",
  ],
  [
    "Mira",
    "Mumbai",
    "Finding good light, old bookshops and new reasons to take the long way home.",
    "Reading,Art,Walking",
  ],
  [
    "Kabir",
    "Delhi",
    "Ask me about the mountain trail that turned into a two-day adventure.",
    "Hiking,Cycling,Travel",
  ],
  [
    "Isha",
    "Chennai",
    "Happy to trade a ceramic mug for a really good recipe.",
    "Pottery,Cooking,Design",
  ],
  [
    "Arjun",
    "Jaipur",
    "An early riser for the cricket pitch or a bakery that opens at six.",
    "Cricket,Baking,Running",
  ],
  [
    "Tara",
    "Goa",
    "A beach walk and a second-hand camera are my ideal weekend.",
    "Film,Swimming,Photography",
  ],
  [
    "Rohan",
    "Kochi",
    "Always up for a board game and a debate about the rules.",
    "Games,Coffee,Music",
  ],
  [
    "Nila",
    "Hyderabad",
    "Learning a new jazz standard, one very patient neighbour at a time.",
    "Jazz,Piano,Coffee",
  ],
  [
    "Avi",
    "Nagpur",
    "I draw buildings in the margins of every notebook.",
    "Sketching,Design,Travel",
  ],
  [
    "Sana",
    "Pune",
    "Building my balcony garden one cutting at a time.",
    "Plants,Reading,Tea",
  ],
  [
    "Vihaan",
    "Indore",
    "Willing to cycle across town for breakfast.",
    "Cycling,Food,Travel",
  ],
  [
    "Riya",
    "Mumbai",
    "Weekends belong to indie films and long conversations afterward.",
    "Film,Writing,Music",
  ],
  [
    "Neel",
    "Delhi",
    "A quiz night regular with a soft spot for terrible puns.",
    "Trivia,Books,Coffee",
  ],
  [
    "Diya",
    "Bengaluru",
    "Looking for a doubles partner and the perfect dosa.",
    "Tennis,Food,Running",
  ],
  [
    "Manav",
    "Chennai",
    "My travel journal has more sketches than words.",
    "Sketching,Travel,Design",
  ],
  [
    "Leela",
    "Mysuru",
    "Classical dancer who can rarely resist a karaoke invitation.",
    "Dance,Music,Theatre",
  ],
  [
    "Veer",
    "Goa",
    "I collect tide charts and recipes that need just one pan.",
    "Surfing,Cooking,Camping",
  ],
  [
    "Asha",
    "Kochi",
    "My best afternoons start at a tiny art gallery.",
    "Art,Design,Reading",
  ],
  [
    "Kian",
    "Jaipur",
    "Learning to make pasta and name the stars.",
    "Cooking,Space,Hiking",
  ],
  [
    "Zoya",
    "Delhi",
    "I know a quiet spot for sketching in almost every park.",
    "Sketching,Nature,Walking",
  ],
  [
    "Nikhil",
    "Pune",
    "Once built a bookshelf to justify buying more books.",
    "DIY,Reading,Games",
  ],
  [
    "Meera",
    "Ahmedabad",
    "I love old textiles and new hiking boots equally.",
    "Design,Hiking,History",
  ],
  [
    "Om",
    "Bhopal",
    "I spend Saturday mornings running along the lake.",
    "Running,Swimming,Tea",
  ],
  [
    "Kavya",
    "Nagpur",
    "I can tell a good story in three pictures.",
    "Photography,Film,Travel",
  ],
  [
    "Rehan",
    "Mumbai",
    "My favourite gigs are the ones in tiny rooms.",
    "Guitar,Music,Coffee",
  ],
  [
    "Pia",
    "Chandigarh",
    "I bake enough bread to feed my whole building.",
    "Baking,Plants,Art",
  ],
  [
    "Sid",
    "Bengaluru",
    "Weekend climber and enthusiastic amateur cook.",
    "Climbing,Cooking,Games",
  ],
  [
    "Noor",
    "Lucknow",
    "Poems in my notebook and snacks in my bag.",
    "Poetry,Food,Walking",
  ],
  [
    "Jay",
    "Chennai",
    "Happiest when a train takes the coastal route.",
    "Travel,Photography,History",
  ],
];
export function seedDemo(db: Database.Database, viewer: string) {
  const insert = db.prepare("INSERT INTO profiles VALUES (?,?,?,?,?,?,?,?)");
  insert.run(viewer, "You", 25, "Demo viewer", "Pune", "[]", "[]", -1);
  people.forEach(([name, city, bio, tags], i) => {
    const photo = {
      url: "/profiles/" + (i + 1) + ".png",
      alt: "Illustrated portrait of " + name,
    };
    const photos = [
      photo,
      {
        url: "/profiles/landscape.png",
        alt: "An illustrated mountain landscape",
      },
    ];
    insert.run(
      "p" + (i + 1),
      name,
      23 + ((i * 3) % 12) + (i % 3),
      bio,
      city,
      JSON.stringify(photos),
      JSON.stringify(tags.split(",")),
      i,
    );
  });
  const privatePool = people.map((_, i) => "p" + (i + 1));
  const incoming = db.prepare(
    "INSERT INTO swipes(actor,target,decision,request_id) VALUES (?,?,'like',?)",
  );
  // This durable marker is also checked in production browser bundles.
  if (privatePool.length < 8) throw new Error("COY_PRIVATE_SEED_POOL");
  for (let i = 0; i < 8; i++)
    incoming.run(
      privatePool.splice(randomInt(privatePool.length), 1)[0],
      viewer,
      randomUUID(),
    );
}
