// Fictional fixtures for review only. Never use these as a production API fallback.
export const offers = [
  {
    id: "o1",
    company: "Atlas Studio",
    initials: "AS",
    title: "Frontend development intern",
    location: "Casablanca",
    mode: "Hybrid",
    type: "Internship",
    skills: ["React", "JavaScript", "CSS"],
    description:
      "Help a small product team build thoughtful, accessible web interfaces. Pair with a mentor, ship improvements, and learn how a feature goes from an idea to production.",
    requirements: [
      "Comfortable with JavaScript and reusable components",
      "Curiosity about accessibility and responsive design",
      "A project you can walk us through",
    ],
    date: "2026-09-20",
  },
  {
    id: "o2",
    company: "Northstar Labs",
    initials: "NL",
    title: "Backend engineering intern",
    location: "Rabat",
    mode: "On-site",
    type: "Internship",
    skills: ["Python", "Django", "SQL"],
    description:
      "Build and test APIs for a growing learning platform. Work alongside engineers on data models, authentication, and reliable services.",
    requirements: [
      "Python fundamentals and relational databases",
      "Experience building a small API",
      "Willingness to write tests and review code",
    ],
    date: "2026-09-19",
  },
  {
    id: "o3",
    company: "Olive Digital",
    initials: "OD",
    title: "Junior full-stack developer",
    location: "Remote",
    mode: "Remote",
    type: "Job",
    skills: ["React", "Node.js", "SQL"],
    description:
      "Join a distributed team creating useful tools for small businesses. Contribute across the interface and API with support from experienced developers.",
    requirements: [
      "An end-to-end personal or team project",
      "Clear written communication",
      "Comfort working with Git",
    ],
    date: "2026-09-18",
  },
  {
    id: "o4",
    company: "Cedar Systems",
    initials: "CS",
    title: "DevOps internship",
    location: "Benguerir",
    mode: "Hybrid",
    type: "Internship",
    skills: ["Linux", "Docker", "Git"],
    description:
      "Learn to automate deployments and understand how applications run. Help improve development environments and service monitoring.",
    requirements: [
      "Comfort using the Linux terminal",
      "Basic Docker knowledge",
      "An interest in automation",
    ],
    date: "2026-09-17",
  },
];
export const initialApplications = [
  { id: "a1", offerId: "o2", status: "Pending", appliedAt: "2026-09-20" },
  { id: "a2", offerId: "o4", status: "Accepted", appliedAt: "2026-09-18" },
];

export function filterOffers(
  items,
  { query = "", type = "All", mode = "All" },
) {
  const needle = query.trim().toLocaleLowerCase();
  return items.filter(
    (offer) =>
      (type === "All" || offer.type === type) &&
      (mode === "All" || offer.mode === mode) &&
      [offer.title, offer.company, offer.location, ...offer.skills]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
  );
}
export function addApplication(items, offerId, appliedAt) {
  if (items.some((item) => item.offerId === offerId)) return items;
  return [
    { id: `application-${offerId}`, offerId, status: "Pending", appliedAt },
    ...items,
  ];
}
