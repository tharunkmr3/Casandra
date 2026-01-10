import StudyDetailClient from "./study-detail-client";

// For static export - optional catch-all routes work with empty params
export async function generateStaticParams() {
  return [];
}

export default function StudyDetailPage() {
  return <StudyDetailClient />;
}
