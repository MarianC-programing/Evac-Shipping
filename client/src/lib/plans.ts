import {
  Weight, Clock, MapPin, Phone, Package, Shield, Infinity, Truck, Headphones, Building,
  Rocket, UserRoundCheck, FileText, TrendingUp, Handshake, type LucideIcon,
} from 'lucide-react';

export interface PlanDef {
  id: string;
  name: string;
  price: string;
  unit: string;
  description: string;
  features: { icon: LucideIcon; text: string }[];
  highlighted: boolean;
}

/** Planes disponibles. Fuente unica para la pagina publica de planes y para "Mi plan". */
export const PLANS: PlanDef[] = [
{
  id: 'basic',
  name: 'Plan Básico',
  price: '$2.99',
  unit: '/lb',
  description: 'Perfecto para usuarios ocasionales',
  features: [
    { icon: Weight, text: 'Hasta 50 lbs por envío' },
    { icon: Clock, text: '7-10 días hábiles' },
    { icon: MapPin, text: 'Rastreo básico' },
    { icon: Phone, text: 'Soporte por email' },
    { icon: Package, text: 'Consolidación gratuita' }
  ],
  highlighted: false
},
{
  id: 'premium',
  name: 'Plan Premium',
  price: '$3.99',
  unit: '/lb',
  description: 'Ideal para usuarios frecuentes',
  features: [
    { icon: Infinity, text: 'Peso ilimitado' },
    { icon: Truck, text: '5-7 días hábiles' },
    { icon: MapPin, text: 'Rastreo en tiempo real' },
    { icon: Headphones, text: 'Soporte 24/7' },
    { icon: Shield, text: 'Seguro hasta $1000' },
    { icon: Package, text: 'Re-empaque gratuito' }
  ],
  highlighted: true
},
{
  id: 'business',
  name: 'Plan Empresa',
  price: '$4.99',
  unit: '/lb',
  description: 'Para necesidades comerciales',
  features: [
    { icon: Building, text: 'Volúmenes altos' },
    { icon: Rocket, text: '3-5 días hábiles' },
    { icon: UserRoundCheck, text: 'Gerente dedicado' },
    { icon: FileText, text: 'Facturación mensual' },
    { icon: TrendingUp, text: 'Reportes detallados' },
    { icon: Handshake, text: 'Tarifas personalizadas' }
  ],
  highlighted: false
}
  ];

export const getPlan = (id: string | null | undefined) => PLANS.find((p) => p.id === id) ?? PLANS[0];
