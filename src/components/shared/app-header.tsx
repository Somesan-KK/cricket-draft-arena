import React from "react";
import { PageHeader, PageHeaderProps } from "./page-header";

export function AppHeader(props: PageHeaderProps) {
  return <PageHeader {...props} />;
}

export { PageHeader };

