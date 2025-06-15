import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Package, 
  Truck, 
  Shield, 
  Clock, 
  MapPin, 
  Star,
  Check,
  ArrowRight,
  Phone,
  Mail,
  Users,
  Globe,
  Award,
  Zap,
  Heart,
  PlayCircle,
  ChevronRight
} from 'lucide-react';
import { useState, useEffect } from 'react';

export default function HomePage() {
  const [currentStat, setCurrentStat] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
    const interval = setInterval(() => {
      setCurrentStat((prev) => (prev + 1) % 4);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const plans = [
    {
      id: 'basic',
      name: 'Plan Básico',
      price: '$2.99',
      unit: '/lb',
      description: 'Perfecto para usuarios ocasionales',
      features: [
        'Hasta 50 lbs por envío',
        '7-10 días hábiles',
        'Rastreo básico',
        'Soporte por email',
        'Consolidación gratuita'
      ],
      popular: false,
      savings: 'Ahorra 20%',
      icon: Package
    },
    {
      id: 'premium',
      name: 'Plan Premium',
      price: '$3.99',
      unit: '/lb',
      description: 'Ideal para usuarios frecuentes',
      features: [
        'Peso ilimitado',
        '5-7 días hábiles',
        'Rastreo en tiempo real',
        'Seguro hasta $1000',
        'Soporte 24/7',
        'Empaque gratis'
      ],
      popular: true,
      savings: 'Ahorra 35%',
      icon: Zap
    },
    {
      id: 'business',
      name: 'Plan Empresa',
      price: '$4.99',
      unit: '/lb',
      description: 'Para necesidades comerciales',
      features: [
        'Volúmenes altos',
        '3-5 días hábiles',
        'Gerente dedicado',
        'Tarifas personalizadas',
        'API integración',
        'Facturación mensual'
      ],
      popular: false,
      savings: 'Ahorra 50%',
      icon: Users
    }
  ];

  const services = [
    {
      icon: Package,
      title: 'Casillero Personal',
      description: 'Tu dirección personal en Miami para recibir todos tus paquetes',
      color: 'from-blue-500 to-blue-600'
    },
    {
      icon: Truck,
      title: 'Envío Express',
      description: 'Entregas rápidas de 5-7 días hábiles a Panamá',
      color: 'from-green-500 to-green-600'
    },
    {
      icon: Shield,
      title: 'Seguro Incluido',
      description: 'Protección completa para todos tus envíos',
      color: 'from-purple-500 to-purple-600'
    },
    {
      icon: Clock,
      title: 'Rastreo 24/7',
      description: 'Monitorea tu paquete en tiempo real desde cualquier lugar',
      color: 'from-orange-500 to-orange-600'
    }
  ];

  const stats = [
    { number: '50,000+', label: 'Paquetes Enviados', icon: Package },
    { number: '10+', label: 'Años de Experiencia', icon: Award },
    { number: '98%', label: 'Satisfacción Cliente', icon: Heart },
    { number: '24/7', label: 'Soporte Disponible', icon: Phone }
  ];

  const testimonials = [
    {
      name: 'María González',
      location: 'Ciudad de Panamá',
      text: 'EVAC ha sido mi salvación para mis compras en línea. Servicio rápido y confiable.',
      rating: 5
    },
    {
      name: 'Carlos Rodríguez',
      location: 'Colón',
      text: 'Excelente atención al cliente. Mis paquetes siempre llegan en perfecto estado.',
      rating: 5
    },
    {
      name: 'Ana Morales',
      location: 'David',
      text: 'Los mejores precios del mercado. Definitivamente recomendado.',
      rating: 5
    }
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 text-white overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl animate-pulse"></div>
          <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-xl animate-pulse delay-1000"></div>
          <div className="absolute -bottom-8 left-20 w-96 h-96 bg-pink-500 rounded-full mix-blend-multiply filter blur-xl animate-pulse delay-2000"></div>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 py-20 sm:px-6 lg:px-8">
          <div className={`text-center transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            <div className="inline-flex items-center bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 mb-6 border border-white/20">
              <Globe className="w-4 h-4 mr-2" />
              <span className="text-sm font-medium">Conectando USA y Panamá desde 2013</span>
            </div>

            <h1 className="text-4xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-white to-blue-100 bg-clip-text text-transparent">
              Envíos Seguros de <span className="text-yellow-300">USA a Panamá</span>
            </h1>
            <p className="text-xl md:text-2xl mb-8 text-blue-100 max-w-3xl mx-auto">
              Tu casillero confiable con más de 10 años conectando Estados Unidos y Panamá. 
              Rápido, seguro y siempre confiable.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
              <Link href="/plans">
                <Button size="lg" className="bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-black font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200">
                  <PlayCircle className="w-5 h-5 mr-2" />
                  Comenzar Ahora
                </Button>
              </Link>
              <Link href="/login">
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="border-2 border-white/30 text-white hover:bg-white/10 backdrop-blur-sm bg-white/5 hover:border-white/50 transition-all duration-200"
                >
                  <Package className="w-5 h-5 mr-2" />
                  Rastrear Paquete
                </Button>
              </Link>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto">
              {stats.map((stat, index) => (
                <div 
                  key={index} 
                  className={`text-center p-4 rounded-lg bg-white/10 backdrop-blur-sm border border-white/20 transition-all duration-500 ${
                    currentStat === index ? 'scale-105 bg-white/20' : 'hover:bg-white/15'
                  }`}
                >
                  <stat.icon className="w-6 h-6 mx-auto mb-2 text-yellow-300" />
                  <div className="text-2xl md:text-3xl font-bold text-white">{stat.number}</div>
                  <div className="text-sm text-blue-100">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Services Section */}
      <div className="py-20 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-100">
              Nuestros Servicios
            </Badge>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
              Todo lo que necesitas para tus envíos
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Soluciones completas diseñadas para hacer tus envíos internacionales más fáciles que nunca
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {services.map((service, index) => (
              <Card key={index} className="group hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 border-0 shadow-lg overflow-hidden">
                <CardContent className="p-8 text-center">
                  <div className={`bg-gradient-to-r ${service.color} w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg`}>
                    <service.icon className="h-8 w-8 text-white" />
                  </div>
                  <h3 className="text-xl font-bold mb-3 text-gray-900">{service.title}</h3>
                  <p className="text-gray-600 mb-4">{service.description}</p>
                  <div className="flex items-center justify-center text-blue-600 font-medium group-hover:text-blue-700">
                    Saber más
                    <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Plans Section */}
      <div className="py-20 bg-gradient-to-b from-white to-blue-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
              Planes de Envío
            </Badge>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
              El plan perfecto para cada necesidad
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Desde usuarios ocasionales hasta empresas grandes, tenemos la solución ideal
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {plans.map((plan) => (
              <Card 
                key={plan.id} 
                className={`relative overflow-hidden transition-all duration-300 hover:shadow-2xl hover:-translate-y-2 ${
                  plan.popular 
                    ? 'ring-4 ring-blue-500 ring-opacity-50 shadow-2xl scale-105' 
                    : 'hover:shadow-xl'
                }`}
              >
                {plan.popular && (
                  <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-blue-500 to-blue-600 text-white py-2 px-4 text-center">
                    <div className="flex items-center justify-center">
                      <Star className="w-4 h-4 mr-1 fill-current" />
                      <span className="font-semibold text-sm">MÁS POPULAR</span>
                    </div>
                  </div>
                )}

                <CardContent className={`p-8 ${plan.popular ? 'pt-16' : ''}`}>
                  <div className="text-center">
                    <div className={`bg-gradient-to-r ${plan.popular ? 'from-blue-500 to-blue-600' : 'from-gray-400 to-gray-500'} w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6`}>
                      <plan.icon className="h-8 w-8 text-white" />
                    </div>

                    <h3 className="text-2xl font-bold text-gray-900 mb-2">
                      {plan.name}
                    </h3>

                    <div className="mb-4">
                      <div className="flex items-center justify-center">
                        <span className="text-5xl font-bold text-gray-900">{plan.price}</span>
                        <span className="text-lg text-gray-500 ml-1">{plan.unit}</span>
                      </div>
                      <Badge className="mt-2 bg-green-100 text-green-800">
                        {plan.savings}
                      </Badge>
                    </div>

                    <p className="text-gray-600 mb-8">{plan.description}</p>

                    <ul className="text-left space-y-3 mb-8">
                      {plan.features.map((feature, index) => (
                        <li key={index} className="flex items-center">
                          <div className="bg-green-100 rounded-full p-1 mr-3">
                            <Check className="h-3 w-3 text-green-600" />
                          </div>
                          <span className="text-gray-700">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <Link href="/plans">
                      <Button 
                        className={`w-full group ${
                          plan.popular 
                            ? 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg' 
                            : 'bg-gray-900 hover:bg-gray-800'
                        } transition-all duration-200 hover:shadow-xl`}
                        size="lg"
                      >
                        Elegir Plan
                        <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Testimonials Section */}
      <div className="py-20 bg-gradient-to-b from-blue-50 to-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-100">
              Testimonios
            </Badge>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
              Lo que dicen nuestros clientes
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <Card key={index} className="hover:shadow-xl transition-shadow duration-300">
                <CardContent className="p-8">
                  <div className="flex items-center mb-4">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                    ))}
                  </div>
                  <p className="text-gray-700 mb-6 italic">"{testimonial.text}"</p>
                  <div>
                    <p className="font-semibold text-gray-900">{testimonial.name}</p>
                    <p className="text-sm text-gray-500">{testimonial.location}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-20 bg-gradient-to-r from-blue-600 to-blue-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            ¿Listo para comenzar?
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            Únete a miles de panameños que confían en EVAC para sus envíos desde Estados Unidos
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/plans">
              <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100 font-semibold">
                <Package className="w-5 h-5 mr-2" />
                Crear Mi Casillero
              </Button>
            </Link>
            <Link href="/contact">
              <Button size="lg" variant="outline" className="border-white text-blue-600 hover:bg-white/10">
                <Phone className="w-5 h-5 mr-2" />
                Hablar con un Experto
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}