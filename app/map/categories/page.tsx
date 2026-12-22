import Link from 'next/link';
import MapCategoryManager from '@/components/map/map-category-manager';
export default function MapCategoriesPage(){return <main><div className="mx-auto max-w-4xl px-4 pt-5 sm:px-6"><Link href="/map" className="text-sm font-medium text-muted-foreground hover:text-foreground">← Back to Map</Link></div><MapCategoryManager/></main>;}
