"use client";
import { motion } from "framer-motion";
import type { ReactNode } from "react";

// template.tsx viene rimontato a ogni navigazione: transizione tra pagine.
export default function Template({ children }: { children: ReactNode }) {
  return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22 }}>{children}</motion.div>;
}
