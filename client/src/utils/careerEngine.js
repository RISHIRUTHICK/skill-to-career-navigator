import { careerPaths } from "../data/careerPaths.js";

export function generateCareerRecommendations(
  assessment = {}
) {
  const selectedSkills = new Set(
    Array.isArray(assessment.technicalSkills)
      ? assessment.technicalSkills
      : []
  );

  const careerInterest =
    assessment.careerInterest || "Not sure yet";

  const recommendations = careerPaths.map((career) => {
    const requiredSkills = Object.entries(career.skills);

    const totalWeight = requiredSkills.reduce(
      (total, [, weight]) => total + weight,
      0
    );

    const matchedSkills = requiredSkills
      .filter(([skill]) => selectedSkills.has(skill))
      .map(([skill]) => skill);

    const missingSkills = requiredSkills
      .filter(([skill]) => !selectedSkills.has(skill))
      .sort((a, b) => b[1] - a[1])
      .map(([skill]) => skill);

    const matchedWeight = requiredSkills.reduce(
      (total, [skill, weight]) =>
        total + (selectedSkills.has(skill) ? weight : 0),
      0
    );

    const skillMatch =
      totalWeight > 0
        ? Math.round((matchedWeight / totalWeight) * 100)
        : 0;

    const preferredCareer =
      career.title === careerInterest;

    const roadmap = missingSkills.map((skill, index) => ({
      step: index + 1,
      title: `Learn ${skill}`,
      description:
        `Study the fundamentals of ${skill} and practice with exercises.`,
    }));

    roadmap.push({
      step: roadmap.length + 1,
      title: "Build a practical project",
      description:
        "Apply your knowledge and create a portfolio project.",
    });

    return {
      id: career.id,
      title: career.title,
      description: career.description,
      skillMatch,
      preferredCareer,
      matchedSkills,
      missingSkills,
      roadmap,
      projects: [...career.projects],
    };
  });

  return recommendations
    .filter(
      (career) =>
        career.skillMatch > 0 || career.preferredCareer
    )
    .sort(
      (a, b) =>
        Number(b.preferredCareer) -
          Number(a.preferredCareer) ||
        b.skillMatch - a.skillMatch ||
        a.title.localeCompare(b.title)
    )
    .slice(0, 3);
}