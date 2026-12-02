import * as analytics from "./aws-data-analytics-visual-cheat-sheet/data";
import * as databases from "./aws-databases-visual-cheat-sheet/data";

/** The visual cheat sheets, for the /guides and /aws hubs. `category` places them on /aws. */
export const VISUAL_SHEETS = [
  { slug: databases.SLUG, title: databases.TITLE, summary: databases.SUMMARY, category: "Database", label: "AWS databases, visualized" },
  { slug: analytics.SLUG, title: analytics.TITLE, summary: analytics.SUMMARY, category: "Data and analytics", label: "Athena, Redshift, Glue, EMR, OpenSearch, QuickSight, Lake Formation" },
];
