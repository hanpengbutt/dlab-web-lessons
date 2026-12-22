import Image from "next/image";

export function DlabLogo() {
  return <Image src="/d-lab-logo.png" alt="D·LAB" width={720} height={343} className="logo" priority />;
}
