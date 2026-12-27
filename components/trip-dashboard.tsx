'use client'

import { useCallback, useMemo, useState, useEffect, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { AppSplash } from '@/components/app-splash'
import { StatisticsView } from '@/components/v2/StatisticsView'
import { MapExplorerView } from '@/components/v2/MapExplorerView'
import { GoldWingManagerView } from '@/components/v2/GoldWingManagerView'
import TravelChecklist from '@/components/checklist/TravelChecklist'
import { AtlasHome } from '@/components/atlas/AtlasHome'
import {
  Bike,
  Route,
  Gauge,
  CloudUpload,
  CheckCircle2,
  Loader2,
  Map as MapIcon,
  Plus,
  Trash2,
  Euro,
  Play,
  FolderHeart,
  Pencil,
  Receipt,
  FileText,
  Clock3,
  Coffee,
  Menu,
  X,
  LayoutDashboard,
  Luggage,
  BarChart3,
  Globe2,
  Wrench,
  Settings,
  ChevronRight,
  ListChecks,
  MapPin,
  Plane,
  Car,
  MapPinned,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GpxUploader } from '@/components/gpx-uploader'
import { StatCard } from '@/components/stat-card'
import { parseGpx, type ParsedTrip } from '@/lib/gpx-parser'
import { updateTripWithGpx, updateTripExpenses, type ExpenseInput } from '@/lib/save-trip'
import { supabase } from '@/lib/supabase'
import { MAX_PLAUSIBLE_SPEED_KMH } from '@/lib/gpx-parser'
import { PlanningTab } from '@/components/trip/PlanningTab'
import { TripOverview } from '@/components/trip/TripOverview'
import { RoadbookView } from '@/components/trip/RoadbookView'
import { TripTabs, type TripTab } from '@/components/trip/TripTabs'
import {
  associateTrackPointsToDays,
  persistTrackPointDayAssignments,
} from '@/lib/track-day-assignment'


const TripMap = dynamic(() => import('@/components/trip-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-secondary/30">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  ),
})

type SaveState = 'idle' | 'saving' | 'saved'
type TripStatus = 'pianificato' | 'in_corso' | 'completato'
type TravelType = 'moto' | 'auto' | 'aereo' | 'misto' | 'altro'
type AppMode = 'select' | 'live' | 'gpx' | 'edit_expenses'
type ActiveTab = TripTab
type FoundationView =
  | 'dashboard'
  | 'trips'
  | 'checklist'
  | 'mapExplorer'
  | 'statistics'
  | 'motorcycle'
  | 'atlas'
  | 'settings'

function tripStatusLabel(status: TripStatus): string {
  if (status === 'in_corso') return 'In corso'
  if (status === 'completato') return 'Completato'
  return 'Pianificato'
}

function travelTypeLabel(type: TravelType): string {
  if (type === 'auto') return '🚗 Auto'
  if (type === 'aereo') return '✈️ Aereo'
  if (type === 'misto') return '🔀 Misto'
  if (type === 'altro') return '🌍 Altro'
  return '🏍️ Moto'
}

function tripStatusClasses(status: TripStatus): string {
  if (status === 'completato') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
  }

  if (status === 'in_corso') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-500'
  }

  return 'border-sky-500/30 bg-sky-500/10 text-sky-500'
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function DashboardMetric({ label, value, icon, action, onClick, kind }: { label: string; value: string; icon: ReactNode; action: string; onClick: () => void; kind: 'trips' | 'places' | 'road' | 'flight' }) {
  const backdrop =
    kind === 'places' ? <MapPinned className="size-24" /> :
    kind === 'flight' ? <Plane className="size-24" /> :
    <Route className="size-24" />

  return (
    <button type="button" onClick={onClick} className="group relative min-h-[112px] overflow-hidden rounded-2xl border border-[#1766a1] bg-gradient-to-br from-[#0c3c66] via-[#0a3155] to-[#08233e] p-4 text-left shadow-[0_12px_32px_rgba(0,0,0,0.2)] transition hover:-translate-y-0.5 hover:border-primary sm:p-5">
      <div className="pointer-events-none absolute -bottom-7 -right-5 rotate-[-8deg] text-[#2d6b9c]/35">{backdrop}</div>
      <div className="relative z-10 flex items-center gap-4">
        <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${kind === 'places' ? 'bg-orange-400/15 text-orange-400' : 'bg-primary/15 text-primary'}`}>{icon}</div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-slate-300">{label}</p>
          <p className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">{value}</p>
          <p className="mt-2 flex items-center gap-1 text-[10px] font-bold text-primary">{action}<ChevronRight className="size-3" /></p>
        </div>
      </div>
    </button>
  )
}

function TripTypeArtwork({ type }: { type: TravelType }) {
  if (type === 'auto') {
    return (
      <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-sky-400 via-blue-500 to-[#0b3153]">
        <div className="absolute inset-x-0 bottom-0 h-[48%] bg-[#19364b]" />
        <div className="absolute -bottom-10 left-1/2 h-28 w-[120%] -translate-x-1/2 rotate-[-7deg] rounded-[50%] border-[18px] border-slate-300/80" />
        <Car className="absolute bottom-5 left-1/2 size-14 -translate-x-1/2 text-white drop-shadow-lg" />
        <div className="absolute left-5 top-4 h-12 w-24 rounded-[50%] bg-white/15 blur-xl" />
      </div>
    )
  }
  if (type === 'aereo') {
    return (
      <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-sky-300 via-blue-500 to-[#153b72]">
        <div className="absolute left-6 top-5 h-7 w-20 rounded-full bg-white/30 blur-md" />
        <div className="absolute right-3 top-10 h-8 w-24 rounded-full bg-white/20 blur-md" />
        <Plane className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 -rotate-12 text-white drop-shadow-lg" />
      </div>
    )
  }
  if (type === 'misto' || type === 'altro') {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-cyan-500 via-blue-600 to-[#0a2948]">
        <MapPinned className="size-16 text-white drop-shadow-lg" />
        <Route className="absolute -bottom-7 -right-4 size-24 text-white/15" />
      </div>
    )
  }
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-sky-400 via-[#2378b7] to-[#0b3153]">
      <div className="absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-[#12324a] to-[#2e6682]" />
      <div className="absolute -bottom-12 left-1/2 h-32 w-[125%] -translate-x-1/2 rotate-[6deg] rounded-[50%] border-[18px] border-slate-300/80" />
      <Bike className="absolute bottom-5 left-1/2 size-14 -translate-x-1/2 text-white drop-shadow-lg" />
      <div className="absolute right-6 top-4 h-14 w-28 rounded-[50%] bg-white/15 blur-xl" />
    </div>
  )
}

//Stati 
export function TripDashboard() {
  const [mode, setMode] = useState<AppMode>('select')
  const [activeTab, setActiveTab] = useState<ActiveTab>('expenses')
  const [foundationView, setFoundationView] =
    useState<FoundationView>('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requestedView = params.get('view')

    if (requestedView === 'atlas') {
      setMode('select')
      setFoundationView('atlas')
    }
  }, [])

  const [trip, setTrip] = useState<ParsedTrip | null>(null)
  const [customName, setCustomName] = useState<string>('')
  const [customDate, setCustomDate] = useState<string>('')
  const [customEndDate, setCustomEndDate] = useState<string>('')
  const [tripStatus, setTripStatus] =
    useState<TripStatus>('pianificato')
  const [travelType, setTravelType] = useState<TravelType>('moto')
  const [flightKm, setFlightKm] = useState<string>('0')
  const [roadKm, setRoadKm] = useState<string>('0')
  
  const [expenseCategories, setExpenseCategories] = useState<any[]>([])
  const [allTrips, setAllTrips] = useState<any[]>([])
  const [atlasPlaceCount, setAtlasPlaceCount] = useState(0)
  const [manualTripPlaces, setManualTripPlaces] = useState<any[]>([])
  const [editingTripId, setEditingTripId] = useState<string | null>(null)

  // Stati singola spesa
  const [expenses, setExpenses] = useState<ExpenseInput[]>([])
  const [selectedCatId, setSelectedCatId] = useState<number>(1)
  const [expenseAmount, setExpenseAmount] = useState<string>('')
  const [expenseNotes, setExpenseNotes] = useState<string>('')
  const [expenseDate, setExpenseDate] = useState<string>('')
  const [showNewExpenseCategory, setShowNewExpenseCategory] = useState(false)
  const [newExpenseCategory, setNewExpenseCategory] = useState('')
  const [savingExpenseCategory, setSavingExpenseCategory] = useState(false)
  const [expenseCategoryError, setExpenseCategoryError] = useState<string | null>(null)

  // Note viaggio testuali libere
  const [tripNotes, setTripNotes] = useState<string>('')
  const [tripDays, setTripDays] = useState<any[]>([])
  const [dayTitle, setDayTitle] = useState<string>('')
  const [dayDate, setDayDate] = useState<string>('')
  const [dayNotes, setDayNotes] = useState<string>('')
  const [dayStartCity, setDayStartCity] = useState<string>('')
  const [dayEndCity, setDayEndCity] = useState<string>('')
  const [dayWaypoints, setDayWaypoints] = useState<string[]>([])
  const [dayPlannedKm, setDayPlannedKm] = useState<string>('')
  const [editingDayId, setEditingDayId] = useState<string | null>(null)

  //Stati x alberghi
  const [accommodations, setAccommodations] = useState<any[]>([])
  const [selectedDayForAccommodation, setSelectedDayForAccommodation] = useState<string | null>(null)
  const [accommodationName, setAccommodationName] = useState('')
  const [accommodationBookingUrl, setAccommodationBookingUrl] = useState('')
  const [accommodationAirbnbUrl, setAccommodationAirbnbUrl] = useState('')
  const [accommodationPrice, setAccommodationPrice] = useState('')
  const [accommodationParking, setAccommodationParking] = useState(false)
  const [accommodationNotes, setAccommodationNotes] = useState('')
  const [editingAccommodationId, setEditingAccommodationId] = useState<string | null>(null)
  const [accommodationAddress, setAccommodationAddress] = useState('')
  const [accommodationCheckInDate, setAccommodationCheckInDate] = useState('')
  const [accommodationCheckOutDate, setAccommodationCheckOutDate] = useState('')
  const [accommodationCheckInTime, setAccommodationCheckInTime] = useState('')
  const [accommodationCheckOutTime, setAccommodationCheckOutTime] = useState('')
  const [accommodationCancellationDate, setAccommodationCancellationDate] = useState('')
  const [accommodationPaymentDate, setAccommodationPaymentDate] = useState('')
  const [accommodationPayAtProperty, setAccommodationPayAtProperty] = useState(false)
  const [accommodationBreakfastIncluded, setAccommodationBreakfastIncluded] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [hasNewGpxLoaded, setHasNewGpxLoaded] = useState(false)
  const [selectedTrackDayId, setSelectedTrackDayId] = useState<string>('all')
  const [assigningTrackDays, setAssigningTrackDays] = useState(false)

  const fetchCategories = async () => {
    const { data } = await supabase
      .from('expense_categories')
      .select('id, name')
      .order('id', { ascending: true })
    
    if (data) {
      setExpenseCategories(data)
      setSelectedCatId((current) => data.some((category) => category.id === current) ? current : (data[0]?.id ?? 0))
    }
  }

  const createExpenseCategory = async () => {
    const name = newExpenseCategory.trim()
    if (!name || savingExpenseCategory) return

    setSavingExpenseCategory(true)
    setExpenseCategoryError(null)
    try {
      // Read the latest categories before inserting, so an existing name is reused.
      const { data: current, error: readError } = await supabase
        .from('expense_categories')
        .select('id, name')
        .order('id', { ascending: true })
      if (readError) throw readError

      const categories = current ?? []
      const existing = categories.find((category) =>
        category.name.trim().toLocaleLowerCase('it-IT') === name.toLocaleLowerCase('it-IT'))
      if (existing) {
        setExpenseCategories(categories)
        setSelectedCatId(existing.id)
      } else {
        const { data, error: insertError } = await supabase
          .from('expense_categories')
          .insert({ name })
          .select('id, name')
          .single()
        if (insertError) throw insertError
        setExpenseCategories([...categories, data])
        setSelectedCatId(data.id)
      }
      setNewExpenseCategory('')
      setShowNewExpenseCategory(false)
    } catch (error) {
      console.error('Errore creazione categoria spesa:', error)
      setExpenseCategoryError('Impossibile salvare la categoria. Riprova.')
    } finally {
      setSavingExpenseCategory(false)
    }
  }

  const fetchAtlasPlaceCount = async () => {
    const { count, error } = await supabase
      .from('places_visited')
      .select('id', { count: 'exact', head: true })

    if (!error) setAtlasPlaceCount(count || 0)
  }

  const fetchAllTrips = async () => {
    const { data, error: dbError } = await supabase
      .from('trips')
      .select(`
        id,
        title,
        trip_date,
        trip_end_date,
        total_km,
        flight_km,
        travel_type,
        notes,
        moving_time_minutes,
        average_moving_speed_kmh,
        stops_count,
        status,
        completed_at
      `)
      .order('trip_date', { ascending: false })
    
    if (dbError) {
      console.error("Errore Supabase:", dbError)
      return
    }

    if (data) {
      const sanitizedTrips = data.map((t) => ({
        ...t,
        total_km:
          t.total_km === null || t.total_km === undefined
            ? 0
            : Number(t.total_km),
        status: (t.status || 'pianificato') as TripStatus,
        travel_type: (t.travel_type || 'moto') as TravelType,
        flight_km: Number(t.flight_km || 0),
      }))
      setAllTrips(sanitizedTrips)
    }
  }

  const fetchTripDays = async (tripId: string) => {
   const { data, error } = await supabase
     .from('trip_days')
     .select('id, trip_id, day_number, travel_date, title, notes, start_city, end_city, planned_km, display_order')
     .eq('trip_id', tripId)
     .order('display_order', { ascending: true })

   if (error) {
     console.error('Errore caricamento pianificazione:', error)
     return
   }

  const days = data || []
  if (days.length === 0) {
    setTripDays([])
    return
  }

  const dayIds = days.map((day: any) => day.id)
  const { data: waypointRows, error: waypointError } = await supabase
    .from('trip_day_waypoints')
    .select('id, trip_day_id, name, display_order')
    .in('trip_day_id', dayIds)
    .order('display_order', { ascending: true })

  if (waypointError) {
    console.warn('Tappe intermedie non disponibili:', waypointError)
  }

  const waypointsByDay = new Map<string, string[]>()
  ;(waypointRows || []).forEach((row: any) => {
    const current = waypointsByDay.get(row.trip_day_id) || []
    current.push(row.name)
    waypointsByDay.set(row.trip_day_id, current)
  })

  setTripDays(days.map((day: any) => ({
    ...day,
    waypoints: waypointsByDay.get(day.id) || [],
  })))
}

const fetchAccommodations = async (tripId: string) => {
  const { data: days, error: daysError } = await supabase
    .from('trip_days')
    .select('id')
    .eq('trip_id', tripId)

  if (daysError) {
    console.error('Errore caricamento giorni per hotel:', daysError)
    return
  }

  const dayIds = (days || []).map((d) => d.id)

  if (dayIds.length === 0) {
    setAccommodations([])
    return
  }

  const { data, error } = await supabase
    .from('accommodations')
    .select('*')
    .in('trip_day_id', dayIds)
    .order('check_in_date', { ascending: true })

  if (error) {
    console.error('Errore caricamento pernottamenti:', error)
    return
  }

  setAccommodations(data || [])
}

const saveTripStops = async (
  tripId: string,
  stops: NonNullable<ParsedTrip['stops']> = [],
) => {
  const { error: deleteError } = await supabase
    .from('trip_stops')
    .delete()
    .eq('trip_id', tripId)

  if (deleteError) throw deleteError

  if (!stops || stops.length === 0) return

  const rows = stops.map((stop) => ({
    trip_id: tripId,
    latitude: stop.lat,
    longitude: stop.lon,
    start_time: stop.startTime,
    end_time: stop.endTime,
    duration_minutes: stop.durationMinutes,
  }))

  const { error: insertError } = await supabase
    .from('trip_stops')
    .insert(rows)

  if (insertError) throw insertError
}

const addAccommodation = async () => {
  if (!selectedDayForAccommodation) {
    alert('Seleziona una giornata.')
    return
  }

  if (!accommodationName.trim()) {
    alert('Inserisci il nome della struttura.')
    return
  }

  const selectedDay = tripDays.find(
    (day) => day.id === selectedDayForAccommodation
  )

  if (selectedDay) {
    const selectedDate = String(selectedDay.travel_date).slice(0, 10)

    const coveringAccommodation = accommodations.find((accommodation) => {
      const checkIn = accommodation.check_in_date
        ? String(accommodation.check_in_date).slice(0, 10)
        : null
      const checkOut = accommodation.check_out_date
        ? String(accommodation.check_out_date).slice(0, 10)
        : null

      if (!checkIn) {
        return accommodation.trip_day_id === selectedDayForAccommodation
      }

      if (!checkOut) {
        return checkIn === selectedDate
      }

      return selectedDate >= checkIn && selectedDate < checkOut
    })

    if (coveringAccommodation) {
      alert(
        `Questa giornata è già coperta dal pernottamento "${coveringAccommodation.name}".`
      )
      return
    }
  }

  const { error } = await supabase
    .from('accommodations')
    .insert([
      {
        trip_day_id: selectedDayForAccommodation,
        name: accommodationName.trim(),
        booking_url: accommodationBookingUrl.trim() || null,
        airbnb_url: accommodationAirbnbUrl.trim() || null,
        price: accommodationPrice ? Number(accommodationPrice) : null,
        parking_available: accommodationParking,
        notes: accommodationNotes.trim() || null,
        address: accommodationAddress.trim() || null,
        check_in_date: accommodationCheckInDate || null,
        check_out_date: accommodationCheckOutDate || null,
        check_in_time: accommodationCheckInTime || null,
        check_out_time: accommodationCheckOutTime || null,
        free_cancellation_until: accommodationCancellationDate || null,
        payment_date: accommodationPayAtProperty
          ? null
          : accommodationPaymentDate || null,
        pay_at_property: accommodationPayAtProperty,
      breakfast_included: accommodationBreakfastIncluded,
        breakfast_included: accommodationBreakfastIncluded,
      },
    ])




  if (error) {
    console.error('Errore inserimento pernottamento:', error)
    alert(`Errore inserimento pernottamento: ${error.message}`)
    return
  }

  setAccommodationName('')
  setAccommodationBookingUrl('')
  setAccommodationAirbnbUrl('')
  setAccommodationPrice('')
  setAccommodationParking(false)
  setAccommodationNotes('')
  setSelectedDayForAccommodation(null)
  setAccommodationAddress('')
  setAccommodationCheckInDate('')
  setAccommodationCheckOutDate('')
  setAccommodationCheckInTime('')
  setAccommodationCheckOutTime('')
  setAccommodationCancellationDate('')
  setAccommodationPaymentDate('')
  setAccommodationPayAtProperty(false)
  setAccommodationBreakfastIncluded(false)

  if (editingTripId) {
    await fetchAccommodations(editingTripId)
  }
}

//Modifica albergo
const startEditAccommodation = (acc: any) => {
  setEditingAccommodationId(acc.id)
  setSelectedDayForAccommodation(acc.trip_day_id)
  setAccommodationName(acc.name || '')
  setAccommodationBookingUrl(acc.booking_url || '')
  setAccommodationAirbnbUrl(acc.airbnb_url || '')
  setAccommodationPrice(acc.price ? String(acc.price) : '')
  setAccommodationParking(!!acc.parking_available)
  setAccommodationNotes(acc.notes || '')
  setAccommodationAddress(acc.address || '')
  setAccommodationCheckInDate(acc.check_in_date || '')
  setAccommodationCheckOutDate(acc.check_out_date || '')
  setAccommodationCheckInTime(
    acc.check_in_time ? String(acc.check_in_time).slice(0, 5) : ''
  )

  setAccommodationCheckOutTime(
    acc.check_out_time ? String(acc.check_out_time).slice(0, 5) : ''
  )
  setAccommodationCancellationDate(acc.free_cancellation_until || '')
  setAccommodationPaymentDate(acc.payment_date || '')
  setAccommodationPayAtProperty(!!acc.pay_at_property)
  setAccommodationBreakfastIncluded(!!acc.breakfast_included)
}

//Salva modifica albergo
const updateAccommodation = async () => {
  if (!editingAccommodationId || !editingTripId) return

  const { error } = await supabase
    .from('accommodations')
    .update({
      name: accommodationName.trim(),
      booking_url: accommodationBookingUrl.trim() || null,
      airbnb_url: accommodationAirbnbUrl.trim() || null,
      price: accommodationPrice ? Number(accommodationPrice) : null,
      parking_available: accommodationParking,
      notes: accommodationNotes.trim() || null,
      address: accommodationAddress.trim() || null,
      check_in_date: accommodationCheckInDate || null,
      check_out_date: accommodationCheckOutDate || null,
      check_in_time: accommodationCheckInTime || null,
      check_out_time: accommodationCheckOutTime || null,
      free_cancellation_until: accommodationCancellationDate || null,
      payment_date: accommodationPayAtProperty
        ? null
        : accommodationPaymentDate || null,
      pay_at_property: accommodationPayAtProperty,
    })
    .eq('id', editingAccommodationId)

  if (error) {
    alert(`Errore aggiornamento pernottamento: ${error.message}`)
    return
  }
 
  //Pulizia degli stati
  setEditingAccommodationId(null)
  setSelectedDayForAccommodation(null)
  setAccommodationName('')
  setAccommodationBookingUrl('')
  setAccommodationAirbnbUrl('')
  setAccommodationPrice('')
  setAccommodationParking(false)
  setAccommodationNotes('')
  setAccommodationAddress('')
  setAccommodationCheckInDate('')
  setAccommodationCheckOutDate('')
  setAccommodationCheckInTime('')
  setAccommodationCheckOutTime('')
  setAccommodationCancellationDate('')
  setAccommodationPaymentDate('')
  setAccommodationPayAtProperty(false)
  setAccommodationBreakfastIncluded(false)

  await fetchAccommodations(editingTripId)
}

//Cancella record albergo
const deleteAccommodation = async (id: string) => {
  if (!editingTripId) return

  const confirmed = confirm('Vuoi eliminare questo pernottamento?')
  if (!confirmed) return

  const { error } = await supabase
    .from('accommodations')
    .delete()
    .eq('id', id)

  if (error) {
    alert(`Errore eliminazione pernottamento: ${error.message}`)
    return
  }

  await fetchAccommodations(editingTripId)
}

const renumberTripDaysByDate = async (tripId: string) => {
  const { data, error } = await supabase
    .from('trip_days')
    .select('id, travel_date, day_number, display_order')
    .eq('trip_id', tripId)
    .order('travel_date', { ascending: true })
    .order('display_order', { ascending: true })
    .order('day_number', { ascending: true })

  if (error) {
    throw new Error(
      `Errore lettura giornate per riordino: ${error.message}`
    )
  }

  const orderedDays = data || []

  // Primo passaggio: numeri temporanei per evitare conflitti con eventuali vincoli univoci.
  for (let index = 0; index < orderedDays.length; index++) {
    const temporaryNumber = 100_000 + index + 1

    const { error: temporaryError } = await supabase
      .from('trip_days')
      .update({
        day_number: temporaryNumber,
        display_order: temporaryNumber,
      })
      .eq('id', orderedDays[index].id)

    if (temporaryError) {
      throw new Error(
        `Errore riordino temporaneo giornate: ${temporaryError.message}`
      )
    }
  }

  // Secondo passaggio: Giorno 1, Giorno 2, Giorno 3... in ordine di data.
  for (let index = 0; index < orderedDays.length; index++) {
    const finalNumber = index + 1

    const { error: finalError } = await supabase
      .from('trip_days')
      .update({
        day_number: finalNumber,
        display_order: finalNumber,
      })
      .eq('id', orderedDays[index].id)

    if (finalError) {
      throw new Error(
        `Errore numerazione definitiva giornate: ${finalError.message}`
      )
    }
  }
}

const encodeDayNotes = (notes: string, waypoints: string[]) => {
  const cleanNotes = notes
    .replace(/\[\[WAYPOINTS:[\s\S]*?\]\]\s*/g, '')
    .trim()
  const clean = waypoints.map((value) => value.trim()).filter(Boolean)
  return `[[WAYPOINTS:${JSON.stringify(clean)}]]\n${cleanNotes}`.trim()
}

const decodeDayNotes = (stored: string | null | undefined) => {
  const value = stored || ''
  const marker = '[[WAYPOINTS:'
  const start = value.indexOf(marker)
  if (start < 0) return { notes: value, waypoints: [] as string[] }
  const end = value.indexOf(']]', start)
  if (end < 0) return { notes: value, waypoints: [] as string[] }
  try {
    const parsed = JSON.parse(value.slice(start + marker.length, end))
    const notes = (value.slice(0, start) + value.slice(end + 2)).replace(/^\s+|\s+$/g, '')
    return { notes, waypoints: Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [] }
  } catch {
    return { notes: value, waypoints: [] as string[] }
  }
}

const addTripDay = async () => {
  if (!editingTripId) {
    alert('Prima salva il viaggio, poi potrai aggiungere le giornate.')
    return
  }

  if (!dayDate) {
    alert('Inserisci la data della giornata.')
    return
  }

  const nextDayNumber =
    tripDays.length > 0
      ? Math.max(...tripDays.map((d) => Number(d.day_number))) + 1
      : 1

  const { data: insertedDay, error } = await supabase
    .from('trip_days')
    .insert([
      {
        trip_id: editingTripId,
        day_number: nextDayNumber,
        display_order: nextDayNumber,
        travel_date: dayDate,
        title:
          dayTitle.trim() ||
          `${dayStartCity.trim() || 'Partenza'} → ${dayEndCity.trim() || 'Arrivo'}`,
        start_city: dayStartCity.trim() || null,
        end_city: dayEndCity.trim() || null,
        planned_km: dayPlannedKm ? Number(dayPlannedKm) : null,
        notes: dayNotes.replace(/\[\[WAYPOINTS:[\s\S]*?\]\]\s*/g, '').trim() || null,
      },
    ])
    .select('id')
    .single()

  if (error) {
    console.error('Errore inserimento giornata:', error)
    alert(`Errore inserimento giornata: ${error.message}`)
    return
  }

  const cleanWaypoints = dayWaypoints.map((name) => name.trim()).filter(Boolean)
  if (insertedDay?.id && cleanWaypoints.length > 0) {
    const { error: waypointError } = await supabase.from('trip_day_waypoints').insert(
      cleanWaypoints.map((name, index) => ({
        trip_day_id: insertedDay.id,
        name,
        display_order: index + 1,
      }))
    )
    if (waypointError) {
      alert(`Giornata salvata, ma errore tappe intermedie: ${waypointError.message}`)
    }
  }

  try {
    await renumberTripDaysByDate(editingTripId)
  } catch (renumberError) {
    console.error('Errore rinumerazione giornate:', renumberError)
    alert(
      renumberError instanceof Error
        ? renumberError.message
        : 'Errore durante la rinumerazione delle giornate.'
    )
  }

  setDayTitle('')
  setDayDate('')
  setDayNotes('')
  setDayStartCity('')
  setDayEndCity('')
  setDayWaypoints([])
  setDayPlannedKm('')

  await fetchTripDays(editingTripId)
}

const startEditTripDay = (day: any) => {
  setEditingDayId(day.id)
  setDayDate(day.travel_date || '')
  setDayStartCity(day.start_city || '')
  setDayEndCity(day.end_city || '')
  setDayPlannedKm(day.planned_km ? String(day.planned_km) : '')
  setDayTitle(day.title || '')
  const decodedDay = decodeDayNotes(day.notes)
  setDayNotes(decodedDay.notes)
  setDayWaypoints(Array.isArray(day.waypoints) && day.waypoints.length > 0 ? day.waypoints : decodedDay.waypoints)
}

const updateTripDay = async () => {
  if (!editingDayId || !editingTripId) return

  const { error } = await supabase
    .from('trip_days')
    .update({
      travel_date: dayDate,
      start_city: dayStartCity.trim() || null,
      end_city: dayEndCity.trim() || null,
      planned_km: dayPlannedKm ? Number(dayPlannedKm) : null,
      title:
        dayTitle.trim() ||
        `${dayStartCity.trim() || 'Partenza'} → ${dayEndCity.trim() || 'Arrivo'}`,
      notes: dayNotes.replace(/\[\[WAYPOINTS:[\s\S]*?\]\]\s*/g, '').trim() || null,
    })
    .eq('id', editingDayId)

  if (error) {
    alert(`Errore aggiornamento giornata: ${error.message}`)
    return
  }

  const { error: deleteWaypointsError } = await supabase
    .from('trip_day_waypoints')
    .delete()
    .eq('trip_day_id', editingDayId)

  if (deleteWaypointsError) {
    alert(`Errore aggiornamento tappe: ${deleteWaypointsError.message}`)
    return
  }

  const cleanWaypoints = dayWaypoints.map((name) => name.trim()).filter(Boolean)
  if (cleanWaypoints.length > 0) {
    const { error: insertWaypointsError } = await supabase
      .from('trip_day_waypoints')
      .insert(cleanWaypoints.map((name, index) => ({
        trip_day_id: editingDayId,
        name,
        display_order: index + 1,
      })))
    if (insertWaypointsError) {
      alert(`Errore salvataggio tappe: ${insertWaypointsError.message}`)
      return
    }
  }

  try {
    await renumberTripDaysByDate(editingTripId)
  } catch (renumberError) {
    console.error('Errore rinumerazione giornate:', renumberError)
    alert(
      renumberError instanceof Error
        ? renumberError.message
        : 'Errore durante la rinumerazione delle giornate.'
    )
  }

  setEditingDayId(null)
  setDayDate('')
  setDayStartCity('')
  setDayEndCity('')
  setDayWaypoints([])
  setDayPlannedKm('')
  setDayTitle('')
  setDayNotes('')

  await fetchTripDays(editingTripId)
}

const removeTripDay = async (dayId: string) => {
  if (!editingTripId) return

  const confirmed = confirm('Vuoi eliminare questa giornata?')
  if (!confirmed) return

  const { error } = await supabase
    .from('trip_days')
    .delete()
    .eq('id', dayId)

  if (error) {
    console.error('Errore eliminazione giornata:', error)
    alert(`Errore eliminazione giornata: ${error.message}`)
    return
  }

  try {
    await renumberTripDaysByDate(editingTripId)
  } catch (renumberError) {
    console.error('Errore rinumerazione giornate:', renumberError)
    alert(
      renumberError instanceof Error
        ? renumberError.message
        : 'Errore durante la rinumerazione delle giornate.'
    )
  }

  await fetchTripDays(editingTripId)
}

  useEffect(() => {
    if (mode === 'select') {
      fetchCategories()
      fetchAllTrips()
      fetchAtlasPlaceCount()
    }
  }, [mode, saveState])

  const startLiveTrip = () => {
    const today = new Date().toISOString().slice(0, 10)
    setMode('live')
    setActiveTab('planning')
    setCustomName('Nuovo viaggio')
    setCustomDate(today)
    setCustomEndDate(today)
    setTripStatus('pianificato')
    setTravelType('moto')
    setFlightKm('0')
    setRoadKm('0')
    setExpenseDate(today)
    setExpenses([])
    setTrip(null)
    setManualTripPlaces([])
    setTripNotes('')
    setEditingTripId(null)
    setHasNewGpxLoaded(false)
    setSelectedTrackDayId('all')
  }

  const startEditingExpenses = async (tripId: string, title: string, dateStr: string, endDateStr: string) => {
    setLoading(true)
    setEditingTripId(tripId)
    setCustomName(title)
    setHasNewGpxLoaded(false)
    setActiveTab('overview')
    setSelectedTrackDayId('all')
    
    const start = dateStr ? dateStr.slice(0, 10) : ''
    setCustomDate(start)
    setCustomEndDate(endDateStr ? endDateStr.slice(0, 10) : start)
    setExpenseDate(start || new Date().toISOString().slice(0, 10))
    
    setExpenses([]) 
    setTrip(null)
    setManualTripPlaces([])

    const { data: mappedPlaces, error: mappedPlacesError } = await supabase
      .from('places_visited')
      .select('id, name, description, latitude, longitude, category, visited_at')
      .eq('trip_id', tripId)
      .order('visited_at', { ascending: true })

    if (mappedPlacesError) {
      console.error('Errore caricamento punti manuali:', mappedPlacesError)
    } else {
      setManualTripPlaces(
        (mappedPlaces || [])
          .filter((place) => Number.isFinite(Number(place.latitude)) && Number.isFinite(Number(place.longitude)))
          .map((place) => ({
            id: place.id,
            name: place.name,
            description: place.description,
            lat: Number(place.latitude),
            lon: Number(place.longitude),
            category: place.category,
            visitedAt: place.visited_at,
          }))
      )
    }

    const currentTripData = allTrips.find(t => t.id === tripId)
    setTripNotes(currentTripData?.notes || '')
    setTripStatus(
      (currentTripData?.status || 'pianificato') as TripStatus
    )
    setTravelType((currentTripData?.travel_type || 'moto') as TravelType)
    setFlightKm(String(Number(currentTripData?.flight_km || 0)))
    setRoadKm(String(Number(currentTripData?.total_km || 0)))

    const { data: stopsData, error: stopsError } = await supabase
      .from('trip_stops')
      .select('latitude, longitude, start_time, end_time, duration_minutes')
      .eq('trip_id', tripId)
      .order('start_time', { ascending: true })

    if (stopsError) {
      console.error('Errore caricamento soste:', stopsError)
    }

    // 1. Scarica le spese esistenti
    const { data: expData, error: expError } = await supabase
      .from('expenses')
      .select('category_id, amount, notes, expense_date')
      .eq('trip_id', tripId)

    if (!expError && expData) {
      setExpenses(expData.map(e => ({
        category_id: e.category_id,
        amount: Number(e.amount),
        notes: e.notes || undefined,
        expense_date: e.expense_date ? e.expense_date.slice(0, 10) : start
      })))
    }

    // 2. Scarica la mappa basandosi sui campi reali: latitude, longitude
    try {
      let pointsData: any[] = []
const pageSize = 1000
let from = 0
while (true) {
  const { data: page, error: pageError } = await supabase
    .from('track_points')
    .select('id, latitude, longitude, elevation, timestamp, speed, trip_day_id')
    .eq('trip_id', tripId)
    .order('timestamp', { ascending: true })
    .range(from, from + pageSize - 1)

  if (pageError) throw pageError
  if (!page || page.length === 0) break

  pointsData = pointsData.concat(page)
  if (page.length < pageSize) break // ultima pagina raggiunta
  from += pageSize

}

      const currentTripData = allTrips.find(t => t.id === tripId)
      const savedKm = currentTripData ? currentTripData.total_km : 0

      if (pointsData && pointsData.length > 0) {
        const validPoints = pointsData
          .filter(p => p.latitude !== null && p.longitude !== null)
          .map(p => ({
            lat: Number(p.latitude),  // Mappa correttamente la colonna del DB su 'lat' per Leaflet
            lon: Number(p.longitude), // Usa p.longitude, NON p.lon! Mappa su 'lon' per Leaflet
            ele: p.elevation !== null ? p.elevation : null,
            time: p.timestamp || null,
            speed: p.speed !== null ? p.speed : null,
            tripDayId: p.trip_day_id || null,
          }))

          let recomputedMaxSpeed = 0
for (const p of pointsData ?? []) {
  const kmh = p.speed !== null && p.speed !== undefined ? Number(p.speed) : null
  if (kmh !== null && !Number.isNaN(kmh) && kmh > 0 && kmh <= MAX_PLAUSIBLE_SPEED_KMH) {
    if (kmh > recomputedMaxSpeed) recomputedMaxSpeed = kmh
  }
}

        if (validPoints.length > 0) {
          setTrip({
            name: title,
            date: dateStr,
            totalKm: Number(savedKm),
            points: validPoints,
            maxSpeedKmh: recomputedMaxSpeed,
            movingTimeMinutes: Number(currentTripData?.moving_time_minutes || 0),
            averageMovingSpeedKmh: Number(
              currentTripData?.average_moving_speed_kmh || 0
            ),
            stops: (stopsData || []).map((stop) => ({
              lat: Number(stop.latitude),
              lon: Number(stop.longitude),
              startTime: stop.start_time,
              endTime: stop.end_time,
              durationMinutes: Number(stop.duration_minutes),
            })),
            maxElevation: null,
            minElevation: null,
            avgElevation: null,
          })
        }
      }
    } catch (err) {
      console.error('Errore recupero punti:', err)
    }

    await fetchTripDays(tripId)
    await fetchAccommodations(tripId)

    setMode('edit_expenses')
    setLoading(false)
  }

  const addExpense = () => {
    if (!expenseCategories.some((category) => category.id === selectedCatId)) {
      alert('Seleziona o crea una categoria di spesa.')
      return
    }
    const amount = parseFloat(expenseAmount)
    if (Number.isNaN(amount) || amount <= 0) {
      alert('Inserisci un importo valido.')
      return
    }
    if (!expenseDate) {
      alert('Seleziona la data della spesa.')
      return
    }
    setExpenses((prev) => [...prev, {
      category_id: selectedCatId,
      amount: amount,
      notes: expenseNotes.trim() || undefined,
      expense_date: expenseDate
    }])
    setExpenseAmount('')
    setExpenseNotes('')
  }

  const removeExpense = (index: number) => {
    setExpenses((prev) => prev.filter((_, i) => i !== index))
  }

  const totalExpensesCost = useMemo(() => {
    return expenses.reduce((sum, exp) => sum + exp.amount, 0).toFixed(2)
  }, [expenses])

  const categorySubtotals = useMemo(() => {
    const subtotals: Record<number, number> = {}
    expenseCategories.forEach(cat => { subtotals[cat.id] = 0 })
    expenses.forEach(exp => {
      if (subtotals[exp.category_id] !== undefined) {
        subtotals[exp.category_id] += exp.amount
      } else {
        subtotals[exp.category_id] = exp.amount
      }
    })
    return subtotals
  }, [expenses, expenseCategories])

  const handleFile = useCallback((fileName: string, content: string) => {
    setError(null)
    setSaveState('idle')

    if (content === '__INVALID__') {
      setError(`Formato non supportato per "${fileName}". Usa un file .gpx.`)
      return
    }

    setLoading(true)
    setTimeout(() => {
      try {
        const fallback = fileName.replace(/\.(gpx|xml)$/i, '')
        const parsed = parseGpx(content, fallback)

        if (parsed.points.length === 0) {
          setError('Nessun punto traccia trovato nel file.')
        } else {
          const fileDate = parsed.date ? parsed.date.slice(0, 10) : new Date().toISOString().slice(0, 10)
          setTrip(parsed)
          setRoadKm(String(parsed.totalKm))
          
          if (mode !== 'edit_expenses') {
            setCustomName(parsed.name)
            setCustomDate(fileDate)
            setCustomEndDate(fileDate)
            setExpenseDate(fileDate)
            setMode('gpx')
            setActiveTab('map')
          } else {
            setHasNewGpxLoaded(true)
            setActiveTab('map')
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Errore nel file.')
      } finally {
        setLoading(false)
      }
    }, 60)
  }, [mode])

  const handleSave = async () => {
    setSaveState('saving')
    try {
      if (mode === 'edit_expenses' && editingTripId) {
        // 1. Determina i chilometri finali corretti
        const currentSavedKm = allTrips.find(t => t.id === editingTripId)?.total_km || 0
        const manualRoadKm = Math.max(0, Number(roadKm) || 0)
        const finalKm = hasNewGpxLoaded && trip ? trip.totalKm : (roadKm.trim() !== '' ? manualRoadKm : currentSavedKm)

        // 2. Aggiorna i dati base del viaggio
        const { error: updateTripError } = await supabase
          .from('trips')
          .update({
            title: customName.trim(),
            trip_date: customDate,
            trip_end_date: customEndDate,
            total_km: finalKm,
            flight_km: Math.max(0, Number(flightKm) || 0),
            travel_type: travelType,
            notes: tripNotes.trim() || null,
            moving_time_minutes: trip?.movingTimeMinutes ?? null,
            average_moving_speed_kmh: trip?.averageMovingSpeedKmh ?? null,
            stops_count: trip?.stops?.length ?? 0,
            status: tripStatus,
            completed_at:
              tripStatus === 'completato'
                ? new Date().toISOString()
                : null,
          })
          .eq('id', editingTripId)

        if (updateTripError) throw updateTripError

        if (trip?.stops) {
          await saveTripStops(editingTripId, trip.stops)
        }

        // 3. Sincronizza le spese (eseguito sempre)
        await updateTripExpenses(editingTripId, expenses)
        
        // 4. Aggiorna i punti mappa SOLO se è stato caricato un nuovo GPX o se sono presenti nello stato
        if (trip && trip.points && trip.points.length > 0) {
          const pointsToUpdate = trip.points.map((p: any) => ({
            lat: Number(p.lat ?? p.latitude),
            lng: Number(p.lon ?? p.longitude),
            ele: p.ele ?? p.elevation ?? null,
            time: p.time ?? p.timestamp ?? null,
            speed: p.speed ?? null
          })).filter(p => p.lat !== undefined && p.lng !== undefined && !isNaN(p.lat) && !isNaN(p.lng))
          
          if (pointsToUpdate.length > 0) {
            await updateTripWithGpx(editingTripId, finalKm, pointsToUpdate)

            if (tripDays.length > 0) {
              await persistTrackPointDayAssignments(
                editingTripId,
                tripDays,
              )
            }
          }
        }

        // Reset e pulizia stato
        setExpenses([])
        setEditingTripId(null)
        setTrip(null)
        setTripNotes('')
        setHasNewGpxLoaded(false)
        setSaveState('saved')
        setMode('select')
        await fetchAllTrips()
        alert('Viaggio aggiornato correttamente nel cloud!')

      } else {
        // RAMO NUOVO INSERIMENTO (Invariato e stabile)
        const titleToSave = customName.trim() || 'Nuovo viaggio'
        const startToSave = customDate || new Date().toISOString().slice(0, 10)
        const endToSave = customEndDate || startToSave
        const manualRoadKm = Math.max(0, Number(roadKm) || 0)
        const kmToSave = trip ? trip.totalKm : manualRoadKm
        const pointsToSave = trip ? trip.points : []

        const { data: tripData, error: tripError } = await supabase
          .from('trips')
          .insert([{
            title: titleToSave,
            trip_date: startToSave,
            trip_end_date: endToSave,
            total_km: kmToSave,
            flight_km: Math.max(0, Number(flightKm) || 0),
            travel_type: travelType,
            notes: tripNotes.trim() || null,
            moving_time_minutes: trip?.movingTimeMinutes ?? null,
            average_moving_speed_kmh: trip?.averageMovingSpeedKmh ?? null,
            stops_count: trip?.stops?.length ?? 0,
            status: tripStatus,
            completed_at:
              tripStatus === 'completato'
                ? new Date().toISOString()
                : null,
          }])
          .select()
          .single()

        if (tripError) throw tripError

        if (tripData) {
          if (pointsToSave.length > 0) {
            const formattedPointsToSave = pointsToSave.map((p: any) => ({
              lat: Number(p.lat ?? p.latitude),
              lng: Number(p.lon ?? p.longitude),
              ele: p.ele ?? p.elevation ?? null,
              time: p.time ?? p.timestamp ?? null,
              speed: p.speed ?? null
            })).filter(p => p.lat !== undefined && p.lng !== undefined && !isNaN(p.lat) && !isNaN(p.lng))

            if (formattedPointsToSave.length > 0) {
              await updateTripWithGpx(tripData.id, kmToSave, formattedPointsToSave)

              if (tripDays.length > 0) {
                await persistTrackPointDayAssignments(
                  tripData.id,
                  tripDays,
                )
              }
            }
          }

          if (trip?.stops) {
            await saveTripStops(tripData.id, trip.stops)
          }

          if (expenses.length > 0) {
            await updateTripExpenses(tripData.id, expenses)
          }
        }
        
        setExpenses([])
        setTrip(null)
        setTripNotes('')
        setHasNewGpxLoaded(false)
        setSaveState('saved')
        setMode('select')
        await fetchAllTrips()
        alert('Nuovo viaggio memorizzato nel cloud!')
      }
    } catch (err) {
      setSaveState('idle')
      console.error("Errore bloccante durante il salvataggio:", err)
      alert(`Errore nel salvataggio: ${err instanceof Error ? err.message : JSON.stringify(err)}`)
    }
  }

  const assignedTrackPoints = useMemo(() => {
    if (!trip?.points) return []

    return associateTrackPointsToDays(
      trip.points as any[],
      tripDays,
    )
  }, [trip?.points, tripDays])

  const displayedTrackPoints = useMemo(() => {
    if (selectedTrackDayId === 'all') return assignedTrackPoints

    return assignedTrackPoints.filter(
      (point) => point.tripDayId === selectedTrackDayId,
    )
  }, [assignedTrackPoints, selectedTrackDayId])

  const displayedStops = useMemo(() => {
    if (!trip?.stops) return []
    if (selectedTrackDayId === 'all') return trip.stops

    const selectedDay = tripDays.find(
      (day) => day.id === selectedTrackDayId,
    )

    if (!selectedDay) return []

    const selectedDate = String(selectedDay.travel_date).slice(0, 10)

    return trip.stops.filter(
      (stop) =>
        new Date(stop.startTime).toISOString().slice(0, 10) ===
        selectedDate,
    )
  }, [trip?.stops, tripDays, selectedTrackDayId])

  const calculateDisplayedStats = useMemo(() => {
    const points = displayedTrackPoints
    if (points.length === 0) return null

    const toRad = (degrees: number) => (degrees * Math.PI) / 180
    const haversineKm = (
      lat1: number,
      lon1: number,
      lat2: number,
      lon2: number,
    ) => {
      const radius = 6371
      const dLat = toRad(lat2 - lat1)
      const dLon = toRad(lon2 - lon1)
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) *
          Math.cos(toRad(lat2)) *
          Math.sin(dLon / 2) ** 2
      return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    }

    let km = 0
    let maxSpeed = 0
    let speedSum = 0
    let speedCount = 0

    for (let index = 1; index < points.length; index++) {
      km += haversineKm(
        Number(points[index - 1].lat),
        Number(points[index - 1].lon),
        Number(points[index].lat),
        Number(points[index].lon),
      )
    }

    for (const point of points) {
      const speed = Number(point.speed)

      if (
        Number.isFinite(speed) &&
        speed > 0 &&
        speed <= MAX_PLAUSIBLE_SPEED_KMH
      ) {
        maxSpeed = Math.max(maxSpeed, speed)
        speedSum += speed
        speedCount++
      }
    }

    const firstTime = points.find((point) => point.time)?.time
    const lastTime = [...points].reverse().find((point) => point.time)?.time

    let movingMinutes = 0

    if (firstTime && lastTime) {
      const start = new Date(firstTime).getTime()
      const end = new Date(lastTime).getTime()

      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        movingMinutes = Math.round((end - start) / 60_000)
      }
    }

    const hours = Math.floor(movingMinutes / 60)
    const minutes = movingMinutes % 60

    return {
      km: km.toFixed(1),
      maxSpeed: maxSpeed > 0 ? maxSpeed.toFixed(0) : '—',
      averageSpeed:
        speedCount > 0
          ? (speedSum / speedCount).toFixed(1)
          : '—',
      movingTime:
        movingMinutes > 0
          ? hours > 0
            ? `${hours}h ${minutes}m`
            : `${minutes}m`
          : '—',
    }
  }, [displayedTrackPoints])

  const selectedTrackDay = useMemo(
    () =>
      tripDays.find((day) => day.id === selectedTrackDayId) ?? null,
    [tripDays, selectedTrackDayId],
  )

  const handleAssignTrackDays = async () => {
    if (!editingTripId || tripDays.length === 0) return

    setAssigningTrackDays(true)

    try {
      const result = await persistTrackPointDayAssignments(
        editingTripId,
        tripDays,
      )

      alert(
        `Associazione completata: ${result.assigned} punti associati, ${result.unassigned} senza giornata.`,
      )

      await startEditingExpenses(
        editingTripId,
        customName,
        customDate,
        customEndDate,
      )

      setActiveTab('map')
    } catch (assignmentError) {
      console.error('Errore associazione giornate GPX:', assignmentError)
      alert(
        `Errore associazione giornate: ${
          assignmentError instanceof Error
            ? assignmentError.message
            : String(assignmentError)
        }`,
      )
    } finally {
      setAssigningTrackDays(false)
    }
  }

  const stats = useMemo(() => {
    if (!trip) return null

    if (selectedTrackDayId !== 'all') {
      return calculateDisplayedStats
    }

    const movingMinutes = Math.round(trip.movingTimeMinutes ?? 0)
    const movingHours = Math.floor(movingMinutes / 60)
    const remainingMinutes = movingMinutes % 60

    const movingTimeLabel =
      movingHours > 0
        ? `${movingHours}h ${remainingMinutes}m`
        : `${remainingMinutes}m`

    return {
      km: trip.totalKm.toFixed(1),
      maxSpeed:
        trip.maxSpeedKmh > 0
          ? trip.maxSpeedKmh.toFixed(0)
          : '—',
      averageSpeed:
        (trip.averageMovingSpeedKmh ?? 0) > 0
          ? Number(trip.averageMovingSpeedKmh).toFixed(1)
          : '—',
      movingTime: movingTimeLabel,
      stopsCount: trip.stops?.length ?? 0,
    }
  }, [trip, selectedTrackDayId, calculateDisplayedStats])

  const hasValidPoints = useMemo(() => {
    return (
      displayedTrackPoints.length > 0 &&
      Number.isFinite(Number(displayedTrackPoints[0].lat)) &&
      Number.isFinite(Number(displayedTrackPoints[0].lon))
    )
  }, [displayedTrackPoints])

  const foundationStats = useMemo(() => {
    const totalKm = allTrips.reduce(
      (sum, currentTrip) =>
        sum + Number(currentTrip.total_km || 0),
      0,
    )

    const totalFlightKm = allTrips.reduce(
      (sum, currentTrip) =>
        sum + Number(currentTrip.flight_km || 0),
      0,
    )

    const tripsWithDates = allTrips
      .filter((currentTrip) => currentTrip.trip_date)
      .sort(
        (a, b) =>
          new Date(b.trip_date).getTime() -
          new Date(a.trip_date).getTime(),
      )

    return {
      tripCount: allTrips.length,
      totalKm,
      totalFlightKm,
      placeCount: atlasPlaceCount,
      recentTrips: tripsWithDates.slice(0, 4),
      latestTrip: tripsWithDates[0] ?? null,
    }
  }, [allTrips, atlasPlaceCount])

  const selectFoundationView = (view: FoundationView) => {
    setFoundationView(view)
    setMobileMenuOpen(false)

    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/')
    }

    if (mode !== 'select') {
      setMode('select')
      setTrip(null)
      setEditingTripId(null)
      setExpenses([])
      setSaveState('idle')
      setHasNewGpxLoaded(false)
    }
}

  const foundationNavigation = [
    {
      id: 'dashboard' as const,
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'trips' as const,
      label: 'Viaggi',
      icon: Luggage,
    },
    {
      id: 'checklist' as const,
      label: 'Checklist partenza',
      icon: ListChecks,
    },
    {
      id: 'mapExplorer' as const,
      label: 'Mappa viaggi',
      icon: Globe2,
    },
    {
      id: 'statistics' as const,
      label: 'Statistiche',
      icon: BarChart3,
    },
    {
      id: 'motorcycle' as const,
      label: 'GoldWing',
      icon: Wrench,
    },
    {
      id: 'atlas' as const,
      label: 'Atlante',
      icon: MapPin,
    },
    {
      id: 'settings' as const,
      label: 'Impostazioni',
      icon: Settings,
    },
  ]

  return (
    <>
      <AppSplash />

      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-background text-foreground">
        {mobileMenuOpen && (
          <button
            type="button"
            aria-label="Chiudi menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm lg:hidden"
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-[80] flex w-[250px] flex-col border-r border-sidebar-border bg-sidebar shadow-2xl transition-transform duration-200 lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/viaggi-logo.png"
                alt="Viaggi"
                width={44}
                height={44}
                priority
                className="size-10 shrink-0 rounded-xl"
              />

              <div className="min-w-0">
                <p className="truncate text-sm font-black">Viaggi</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-primary">
                  I miei viaggi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:hidden"
            >
              <X className="size-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {foundationNavigation.map((item) => {
              const Icon = item.icon
              const active =
                mode === 'select' && foundationView === item.id

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectFoundationView(item.id)}
                  className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-bold transition-all ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-[0_8px_22px_rgba(22,137,255,0.28)]'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {active && <ChevronRight className="size-3.5" />}
                </button>
              )
            })}
          </nav>

          <div className="border-t border-border p-3">
            <div className="rounded-lg bg-secondary/40 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                Ambiente
              </p>
              <p className="mt-1 text-xs font-bold text-foreground">
                Branch version-2
              </p>
              <p className="mt-1 text-[9px] leading-relaxed text-muted-foreground">
                La versione 1.0 pubblica resta invariata sul branch main.
              </p>
            </div>
          </div>
        </aside>

        <div className="min-h-screen lg:pl-[250px]">
          <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur">
            <div className="flex w-full items-center justify-between px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="rounded-lg border border-border p-2 text-muted-foreground lg:hidden"
                >
                  <Menu className="size-4" />
                </button>

                <div className="min-w-0">
                  <h1 className="truncate text-xs font-black sm:text-base">
                    {mode !== 'select'
                      ? customName || 'Gestione viaggio'
                      : foundationNavigation.find(
                          (item) => item.id === foundationView,
                        )?.label || 'Dashboard'}
                  </h1>

                  <p className="hidden text-[10px] text-muted-foreground sm:block">
                    Viaggi · I miei viaggi
                  </p>
                </div>
              </div>

              {mode !== 'select' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 rounded-lg px-2.5 text-[10px] sm:h-9 sm:px-3 sm:text-xs"
                  onClick={() => {
                    setMode('select')
                    setFoundationView('trips')
                    setTrip(null)
                    setEditingTripId(null)
                    setExpenses([])
                    setSaveState('idle')
                    setHasNewGpxLoaded(false)
                  }}
                >
                  Torna ai viaggi
                </Button>
              )}
            </div>
          </header>

          <main className="w-full px-3 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-6 lg:px-8">
        {mode === 'select' && foundationView === 'dashboard' && (
          <div className="space-y-4 sm:space-y-6">
            <section className="relative overflow-hidden rounded-3xl border border-border bg-[#071523] shadow-[0_18px_50px_rgba(0,0,0,0.32)]">
              <button
                type="button"
                onClick={() => setFoundationView('trips')}
                className="block w-full overflow-hidden rounded-3xl text-left"
                aria-label="Apri i miei viaggi"
              >
                <Image
                  src="/viaggi-dashboard-hero.png"
                  alt="Viaggi, ogni viaggio è una nuova storia"
                  width={1695}
                  height={377}
                  priority
                  sizes="(max-width: 640px) 100vw, 1400px"
                  className="h-auto w-full object-contain"
                />
              </button>
            </section>

            <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <DashboardMetric kind="trips" label="Viaggi archiviati" value={String(foundationStats.tripCount)} icon={<Route className="size-7" />} action="Vedi tutti" onClick={() => setFoundationView('trips')} />
              <DashboardMetric kind="places" label="Luoghi visitati" value={String(foundationStats.placeCount)} icon={<MapPinned className="size-7" />} action="Vedi la mappa" onClick={() => setFoundationView('atlas')} />
              <DashboardMetric kind="road" label="Km su strada" value={foundationStats.totalKm.toLocaleString('it-IT', { maximumFractionDigits: 0 })} icon={<Route className="size-7" />} action="Vedi statistiche" onClick={() => setFoundationView('statistics')} />
              <DashboardMetric kind="flight" label="Km volo" value={foundationStats.totalFlightKm.toLocaleString('it-IT', { maximumFractionDigits: 0 })} icon={<Plane className="size-7" />} action="Vedi dettagli" onClick={() => setFoundationView('statistics')} />
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-primary">Archivio</p>
                  <h2 className="mt-1 text-lg font-black">Viaggi recenti</h2>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setFoundationView('trips')} className="text-[10px] font-bold text-primary">Vedi tutti <ChevronRight className="ml-1 size-3" /></Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {foundationStats.recentTrips.map((recentTrip) => (
                  <button key={recentTrip.id} type="button" onClick={() => startEditingExpenses(recentTrip.id, recentTrip.title, recentTrip.trip_date, recentTrip.trip_end_date)} className="group overflow-hidden rounded-2xl border border-border bg-card text-left shadow-[0_12px_30px_rgba(0,0,0,0.2)] transition hover:-translate-y-0.5 hover:border-primary/60">
                    <div className="relative h-24 overflow-hidden bg-[#0b2743]">
                      <TripTypeArtwork type={(recentTrip.travel_type || 'moto') as TravelType} />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#071523]/35 to-transparent" />
                    </div>
                    <div className="p-4">
                      <p className="truncate text-sm font-black">{recentTrip.title}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">{formatDate(recentTrip.trip_date)}{recentTrip.trip_end_date ? ` — ${formatDate(recentTrip.trip_end_date)}` : ''}</p>
                      <div className="mt-3 flex items-center justify-between text-[10px]">
                        <span className="font-bold text-slate-300">{travelTypeLabel(recentTrip.travel_type || 'moto')}</span>
                        <span className="font-black text-primary">{recentTrip.travel_type === 'aereo' ? `${Number(recentTrip.flight_km || 0).toLocaleString('it-IT')} km volo` : `${Number(recentTrip.total_km || 0).toLocaleString('it-IT')} km`}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
            {foundationStats.latestTrip && (
              <section className="rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[8px] font-bold uppercase tracking-wider text-primary sm:text-[10px]">
                      Riprendi
                    </p>
                    <h3 className="mt-1 truncate text-sm font-black sm:text-lg">
                      {foundationStats.latestTrip.title}
                    </h3>
                    <p className="mt-1 text-[9px] text-muted-foreground sm:text-xs">
                      {Number(
                        foundationStats.latestTrip.total_km || 0,
                      ).toFixed(1)}{' '}
                      km
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      startEditingExpenses(
                        foundationStats.latestTrip.id,
                        foundationStats.latestTrip.title,
                        foundationStats.latestTrip.trip_date,
                        foundationStats.latestTrip.trip_end_date,
                      )
                    }
                    className="h-8 shrink-0 text-[9px] sm:text-[11px]"
                  >
                    Apri
                  </Button>
                </div>
              </section>
            )}
          </div>
        )}

        {mode === 'select' &&
          foundationView === 'checklist' && (
            <TravelChecklist />
          )}

        {mode === 'select' &&
          foundationView === 'mapExplorer' && (
            <MapExplorerView />
          )}

        {mode === 'select' &&
          foundationView === 'statistics' && (
            <StatisticsView />
          )}

        {mode === 'select' &&
          foundationView === 'motorcycle' && (
            <GoldWingManagerView />
          )}

        {mode === 'select' &&
          foundationView === 'atlas' && (
            <AtlasHome />
          )}

        {mode === 'select' &&
          foundationView === 'settings' && (
            <div className="flex min-h-[55vh] items-center justify-center">
              <div className="w-full max-w-xl rounded-2xl border border-dashed border-border bg-card p-6 text-center shadow-sm">
                <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-primary">
                  Foundation
                </span>

                <h2 className="mt-4 text-lg font-black sm:text-2xl">
                  Sezione pronta per la prossima milestone
                </h2>

                <p className="mx-auto mt-2 max-w-md text-[10px] leading-relaxed text-muted-foreground sm:text-sm">
                  La navigazione è già attiva, ma questa funzione non modifica
                  ancora Supabase e verrà sviluppata in un pacchetto separato.
                </p>
              </div>
            </div>
          )}

        {mode === 'select' && foundationView === 'trips' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-[#071523] shadow-[0_18px_50px_rgba(0,0,0,0.28)]">
              <Image
                src="/viaggi-dashboard-hero.png"
                alt="I miei viaggi"
                width={1695}
                height={377}
                priority
                sizes="(max-width: 640px) 100vw, 1400px"
                className="h-auto w-full object-contain"
              />
            </div>
            <div className="grid gap-4">
              <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:space-y-4 sm:p-5">
                <div className="space-y-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary sm:size-10">
                    <Play className="size-4 sm:size-5" />
                  </div>
                  <h3 className="text-sm font-bold sm:text-base">Nuovo viaggio</h3>
                  <p className="text-[10px] leading-relaxed text-muted-foreground sm:text-xs">
                    Pianifica e registra il viaggio dal telefono: tappe, spese, pernottamenti e percorso. Per moto e auto potrai caricare anche una traccia GPX.
                  </p>
                </div>
                <Button onClick={startLiveTrip} className="h-9 w-full gap-1.5 rounded-lg text-[11px] font-bold sm:h-10 sm:gap-2 sm:rounded-xl sm:text-xs">
                  Nuovo viaggio
                </Button>
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:space-y-3 sm:p-4">
              <div className="flex items-center gap-1.5 border-b border-border/60 pb-2 text-muted-foreground sm:gap-2">
                <FolderHeart className="size-4 text-primary sm:size-4.5" />
                <h3 className="text-xs font-bold text-foreground sm:text-sm">I miei viaggi</h3>
              </div>
              
              {allTrips.length === 0 ? (
                <p className="text-xs text-muted-foreground italic text-center py-4">Nessun viaggio salvato nel database.</p>
              ) : (
                <div className="max-h-[420px] divide-y divide-border/50 overflow-y-auto pr-0.5 sm:max-h-[350px] sm:pr-1">
                  {allTrips.map((t) => (
                    <div key={t.id} className="flex min-w-0 items-center gap-2 py-2 text-xs first:pt-0 last:pb-0 sm:gap-3 sm:py-2.5">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <p className="min-w-0 flex-1 truncate text-xs font-bold text-foreground sm:text-sm">
                            {t.title}
                          </p>

                          <span
                            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider sm:text-[8px] ${tripStatusClasses(
                              (t.status || 'pianificato') as TripStatus
                            )}`}
                          >
                            {tripStatusLabel(
                              (t.status || 'pianificato') as TripStatus
                            )}
                          </span>
                        </div>

                        <p className="flex min-w-0 flex-wrap items-center gap-1 text-[9px] text-muted-foreground sm:text-[11px]">
                          {formatDate(t.trip_date)} • {travelTypeLabel((t.travel_type || 'moto') as TravelType)} • <span className="max-w-full truncate rounded bg-secondary/60 px-1 py-0.5 font-mono font-medium text-foreground">{t.total_km > 0 ? `${t.total_km.toFixed(1)} km` : 'Solo Spese'}</span>
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 shrink-0 gap-1 rounded-md px-2 text-[9px] sm:h-8 sm:rounded-lg sm:px-3 sm:text-[11px]"
                        onClick={() => startEditingExpenses(t.id, t.title, t.trip_date, t.trip_end_date)}
                      >
                        <Pencil className="size-2.5 shrink-0 sm:size-3" />
                        <span className="sm:hidden">Apri</span>
                        <span className="hidden sm:inline">Gestisci</span>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {(mode === 'live' || mode === 'gpx' || mode === 'edit_expenses') && (
          <div className="space-y-4">
            
            <section className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-4">
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Titolo viaggio</span>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Es. Weekend in Trentino"
                    className="block w-full min-w-0 max-w-full rounded-lg border border-border bg-secondary/10 px-2.5 py-2 text-xs font-bold text-foreground focus:border-primary focus:outline-none sm:px-3 sm:text-sm"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Data inizio</span>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="block h-9 w-full min-w-0 max-w-full appearance-none rounded-lg border border-border bg-secondary/10 px-2.5 text-[11px] text-foreground focus:border-primary focus:outline-none sm:h-10 sm:px-3 sm:text-xs"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Data fine</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="block h-9 w-full min-w-0 max-w-full appearance-none rounded-lg border border-border bg-secondary/10 px-2.5 text-[11px] text-foreground focus:border-primary focus:outline-none sm:h-10 sm:px-3 sm:text-xs"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Tipo viaggio</span>
                  <select
                    value={travelType}
                    onChange={(event) => setTravelType(event.target.value as TravelType)}
                    className="block h-9 w-full min-w-0 rounded-lg border border-border bg-secondary/10 px-2.5 text-[11px] font-bold text-foreground focus:border-primary focus:outline-none sm:h-10 sm:px-3 sm:text-xs"
                  >
                    <option value="moto">🏍️ Moto</option>
                    <option value="auto">🚗 Auto</option>
                    <option value="aereo">✈️ Aereo</option>
                    <option value="misto">🔀 Misto</option>
                    <option value="altro">🌍 Altro</option>
                  </select>
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Km strada</span>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={roadKm}
                    onChange={(event) => setRoadKm(event.target.value)}
                    className="block h-9 w-full min-w-0 rounded-lg border border-border bg-secondary/10 px-2.5 text-[11px] font-bold text-foreground focus:border-primary focus:outline-none sm:h-10 sm:px-3 sm:text-xs"
                  />
                  <p className="text-[8px] leading-relaxed text-muted-foreground sm:text-[10px]">
                    Inserisci i km manualmente se non usi un GPX. Caricando un nuovo GPX verranno sostituiti dai km calcolati dalla traccia.
                  </p>
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Km volo</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={flightKm}
                    onChange={(event) => setFlightKm(event.target.value)}
                    className="block h-9 w-full min-w-0 rounded-lg border border-border bg-secondary/10 px-2.5 text-[11px] font-bold text-foreground focus:border-primary focus:outline-none sm:h-10 sm:px-3 sm:text-xs"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]">
                    Stato viaggio
                  </span>

                  <select
                    value={tripStatus}
                    onChange={(event) =>
                      setTripStatus(event.target.value as TripStatus)
                    }
                    className="block h-9 w-full min-w-0 rounded-lg border border-border bg-secondary/10 px-2.5 text-[11px] font-bold text-foreground focus:border-primary focus:outline-none sm:h-10 sm:px-3 sm:text-xs"
                  >
                    <option value="pianificato">Pianificato</option>
                    <option value="in_corso">In corso</option>
                    <option value="completato">Completato</option>
                  </select>

                  <p className="text-[8px] leading-relaxed text-muted-foreground sm:text-[10px]">
                    {tripStatus === 'completato'
                      ? 'Entrerà nelle statistiche definitive.'
                      : 'Non entrerà nelle statistiche definitive.'}
                  </p>
                </div>
              </div>
            </section>

            <TripTabs activeTab={activeTab} onChange={setActiveTab} />

            <div className="grid gap-4">
              {activeTab === 'overview' && (
                <TripOverview
                  title={customName}
                  startDate={customDate}
                  endDate={customEndDate}
                  tripDays={tripDays}
                  accommodations={accommodations}
                  expenses={expenses}
                />
              )}

              {activeTab === 'planning' && (
                <PlanningTab
                  editingTripId={editingTripId}
                  tripDays={tripDays}
                  dayDate={dayDate}
                  setDayDate={setDayDate}
                  dayTitle={dayTitle}
                  setDayTitle={setDayTitle}
                  dayNotes={dayNotes}
                  setDayNotes={setDayNotes}
                  addTripDay={addTripDay}
                  removeTripDay={removeTripDay}
                  formatDate={formatDate}
                  dayStartCity={dayStartCity}
                  setDayStartCity={setDayStartCity}
                  dayEndCity={dayEndCity}
                  setDayEndCity={setDayEndCity}
                  dayWaypoints={dayWaypoints}
                  setDayWaypoints={setDayWaypoints}
                  dayPlannedKm={dayPlannedKm}
                  setDayPlannedKm={setDayPlannedKm}

                  editingDayId={editingDayId}
                  startEditTripDay={startEditTripDay}
                  updateTripDay={updateTripDay}

                  accommodations={accommodations}
                  selectedDayForAccommodation={selectedDayForAccommodation}
                  setSelectedDayForAccommodation={setSelectedDayForAccommodation}
                  accommodationName={accommodationName}
                  setAccommodationName={setAccommodationName}
                  accommodationBookingUrl={accommodationBookingUrl}
                  setAccommodationBookingUrl={setAccommodationBookingUrl}
                  accommodationAirbnbUrl={accommodationAirbnbUrl}
                  setAccommodationAirbnbUrl={setAccommodationAirbnbUrl}
                  accommodationPrice={accommodationPrice}
                  setAccommodationPrice={setAccommodationPrice}
                  accommodationParking={accommodationParking}
                  setAccommodationParking={setAccommodationParking}
                  accommodationNotes={accommodationNotes}
                  setAccommodationNotes={setAccommodationNotes}
                  addAccommodation={addAccommodation}
                  editingAccommodationId={editingAccommodationId}
                  startEditAccommodation={startEditAccommodation}
                  updateAccommodation={updateAccommodation}
                  deleteAccommodation={deleteAccommodation}
                  accommodationAddress={accommodationAddress}
                  setAccommodationAddress={setAccommodationAddress}
                  accommodationCheckInDate={accommodationCheckInDate}
                  setAccommodationCheckInDate={setAccommodationCheckInDate}
                  accommodationCheckOutDate={accommodationCheckOutDate}
                  setAccommodationCheckOutDate={setAccommodationCheckOutDate}
                  accommodationCheckInTime={accommodationCheckInTime}
                  setAccommodationCheckInTime={setAccommodationCheckInTime}
                  accommodationCheckOutTime={accommodationCheckOutTime}
                  setAccommodationCheckOutTime={setAccommodationCheckOutTime}
                  accommodationCancellationDate={accommodationCancellationDate}
                  setAccommodationCancellationDate={setAccommodationCancellationDate}
                  accommodationPaymentDate={accommodationPaymentDate}
                  setAccommodationPaymentDate={setAccommodationPaymentDate}
                  accommodationPayAtProperty={accommodationPayAtProperty}
                  setAccommodationPayAtProperty={setAccommodationPayAtProperty}
                  accommodationBreakfastIncluded={accommodationBreakfastIncluded}
                  setAccommodationBreakfastIncluded={setAccommodationBreakfastIncluded}
                />
             )}
                 
                 {activeTab === 'roadbook' && (
                    <RoadbookView
                      title={customName}
                      startDate={customDate}
                      endDate={customEndDate}
                      tripNotes={tripNotes}
                      tripDays={tripDays}
                      accommodations={accommodations}
                      expenses={expenses}
                      expenseCategories={expenseCategories}
                      trackPoints={assignedTrackPoints}
                      travelType={travelType}
                      formatDate={formatDate}
                    />
                  )}


              {activeTab === 'expenses' && (
                <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">

                  <div className="min-w-0 space-y-3 sm:space-y-4">
                    <div className="space-y-3 rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-4">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Plus className="size-3.5 text-primary sm:size-4" />
                        <h4 className="text-[9px] font-bold uppercase tracking-wider text-foreground sm:text-xs">
                          Nuovo movimento
                        </h4>
                      </div>

                      <div className="grid min-w-0 grid-cols-2 gap-2 rounded-lg border border-border/40 bg-secondary/10 p-2.5 sm:grid-cols-3 sm:gap-2.5 sm:p-3">
                        <div className="col-span-2 min-w-0 space-y-0.5 sm:col-span-1">
                          <div className="flex items-center justify-between gap-1">
                            <label htmlFor="expense-category" className="text-[8px] font-bold uppercase text-muted-foreground sm:text-[10px]">
                              Categoria
                            </label>
                          </div>
                          <div className="flex items-center gap-1">
                          <select
                            id="expense-category"
                            value={selectedCatId || ''}
                            onChange={(e) => setSelectedCatId(parseInt(e.target.value))}
                            className="h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground focus:outline-none sm:text-xs"
                          >
                            {expenseCategories.length === 0 && <option value="">Nessuna categoria</option>}
                            {expenseCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setShowNewExpenseCategory((current) => !current)
                              setExpenseCategoryError(null)
                            }}
                            aria-label="Nuova categoria di spesa"
                            aria-expanded={showNewExpenseCategory}
                            title="Nuova categoria di spesa"
                            className="flex h-9 shrink-0 items-center justify-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2 text-[10px] font-bold text-primary hover:bg-primary/20"
                          >
                            <Plus className="size-3.5" />
                            <span>Nuova</span>
                          </button>
                          </div>
                        </div>

                        {showNewExpenseCategory && (
                          <div className="col-span-2 min-w-0 space-y-2 rounded-lg border border-primary/30 bg-background/70 p-3 sm:col-span-3">
                            <label htmlFor="new-expense-category" className="block text-xs font-semibold text-foreground">Nuova categoria di spesa</label>
                            <div className="flex flex-wrap gap-2">
                              <input
                                id="new-expense-category"
                                type="text"
                                autoFocus
                                maxLength={100}
                                placeholder="Es. Pacchetto viaggio"
                                value={newExpenseCategory}
                                disabled={savingExpenseCategory}
                                onChange={(e) => setNewExpenseCategory(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault()
                                    void createExpenseCategory()
                                  }
                                }}
                                className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                              />
                              <Button type="button" size="sm" disabled={savingExpenseCategory || !newExpenseCategory.trim()} onClick={() => void createExpenseCategory()}>
                                {savingExpenseCategory ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                                Salva
                              </Button>
                              <button type="button" disabled={savingExpenseCategory} onClick={() => {
                                setShowNewExpenseCategory(false)
                                setNewExpenseCategory('')
                                setExpenseCategoryError(null)
                              }} className="rounded-md px-2 text-xs text-muted-foreground hover:text-foreground">Annulla</button>
                            </div>
                            {expenseCategoryError && <p role="alert" className="text-xs text-red-400">{expenseCategoryError}</p>}
                          </div>
                        )}

                        <div className="min-w-0 space-y-0.5">
                          <span className="text-[8px] font-bold uppercase text-muted-foreground sm:text-[10px]">
                            Data spesa
                          </span>
                          <input
                            type="date"
                            value={expenseDate}
                            onChange={(e) => setExpenseDate(e.target.value)}
                            className="block h-9 w-full min-w-0 max-w-full appearance-none rounded-md border border-border bg-background px-2 text-[10px] text-foreground focus:outline-none sm:text-xs"
                          />
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <span className="text-[8px] font-bold uppercase text-muted-foreground sm:text-[10px]">
                            Cifra (€)
                          </span>
                          <div className="relative flex min-w-0 items-center">
                            <Euro className="absolute left-2 size-3 shrink-0 text-muted-foreground" />
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              placeholder="0.00"
                              value={expenseAmount}
                              onChange={(e) => setExpenseAmount(e.target.value)}
                              className="h-9 w-full min-w-0 rounded-md border border-border bg-background pl-6 pr-2 text-[10px] font-bold text-foreground focus:outline-none sm:text-xs"
                            />
                          </div>
                        </div>

                        <div className="col-span-2 min-w-0 space-y-0.5 sm:col-span-3">
                          <span className="text-[8px] font-bold uppercase text-muted-foreground sm:text-[10px]">
                            Dettagli / note
                          </span>
                          <input
                            type="text"
                            placeholder="Es. Benzina Total - Pieno"
                            value={expenseNotes}
                            onChange={(e) => setExpenseNotes(e.target.value)}
                            className="h-9 w-full min-w-0 rounded-md border border-border bg-background px-2.5 text-[10px] text-foreground focus:outline-none sm:text-xs"
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-3">
                          <Button
                            type="button"
                            onClick={addExpense}
                            size="sm"
                            className="h-9 w-full gap-1 rounded-md px-3 text-[10px] font-bold sm:w-auto sm:text-xs"
                          >
                            <Plus className="size-3" />
                            Aggiungi spesa
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-4">
                      <h4 className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-xs">
                        Lista voci inserite ({expenses.length})
                      </h4>

                      {expenses.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-border bg-secondary/5 py-5 text-center text-[9px] italic text-muted-foreground sm:py-6 sm:text-xs">
                          Nessun costo inserito in questo tour.
                        </p>
                      ) : (
                        <div className="max-h-[320px] space-y-2 overflow-y-auto pr-0.5 sm:max-h-[360px] sm:pr-1">
                          {expenses.map((exp, idx) => {
                            const catName =
                              expenseCategories.find(
                                (category) => category.id === exp.category_id
                              )?.name || 'Spesa'

                            return (
                              <div
                                key={idx}
                                className="min-w-0 rounded-lg border border-border/50 bg-background p-2.5 shadow-sm"
                              >
                                <div className="flex min-w-0 items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                      <span className="truncate text-[10px] font-bold text-foreground sm:text-xs">
                                        {catName}
                                      </span>
                                      <span className="rounded bg-secondary px-1 py-0.5 font-mono text-[8px] text-muted-foreground sm:text-[9px]">
                                        {formatDate(exp.expense_date)}
                                      </span>
                                    </div>

                                    {exp.notes && (
                                      <p className="mt-1 break-words text-[9px] italic leading-snug text-muted-foreground sm:text-[11px]">
                                        “{exp.notes}”
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <span className="rounded-md border border-border/10 bg-secondary/50 px-1.5 py-1 font-mono text-[10px] font-bold text-foreground sm:px-2 sm:text-xs">
                                      €{Number(exp.amount).toFixed(2)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => removeExpense(idx)}
                                      aria-label="Elimina spesa"
                                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                                    >
                                      <Trash2 className="size-3 sm:size-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-3 sm:space-y-4">
                    <div className="rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-4">
                      <div className="mb-3 flex min-w-0 items-center justify-between gap-3 border-b border-border/50 pb-2">
                        <span className="min-w-0 text-[9px] font-bold uppercase tracking-wider text-muted-foreground sm:text-xs">
                          Totale speso
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono text-base font-black text-primary sm:text-xl">
                          € {totalExpensesCost}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
                        {expenseCategories.map((cat) => {
                          const subtotal = categorySubtotals[cat.id] || 0

                          return (
                            <div
                              key={cat.id}
                              className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border/20 bg-secondary/10 p-2"
                            >
                              <span className="min-w-0 truncate text-[9px] text-muted-foreground sm:text-xs">
                                {cat.name}
                              </span>
                              <span className="shrink-0 whitespace-nowrap rounded border border-border/30 bg-background px-1.5 py-0.5 font-mono text-[9px] font-bold text-foreground sm:text-xs">
                                € {subtotal.toFixed(2)}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'map' && (
                <div className="space-y-4">
                  {trip && assignedTrackPoints.length > 0 && (
                    <div className="rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <label className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[10px]">
                            Traccia visualizzata
                          </label>

                          <select
                            value={selectedTrackDayId}
                            onChange={(event) =>
                              setSelectedTrackDayId(event.target.value)
                            }
                            className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground sm:max-w-sm sm:text-xs"
                          >
                            <option value="all">
                              Traccia completa ({assignedTrackPoints.length} punti)
                            </option>

                            {tripDays.map((day) => {
                              const pointCount = assignedTrackPoints.filter(
                                (point) => point.tripDayId === day.id,
                              ).length

                              return (
                                <option key={day.id} value={day.id}>
                                  Giorno {day.day_number} · {formatDate(day.travel_date)}
                                  {pointCount > 0 ? ` · ${pointCount} punti` : ' · nessun punto'}
                                </option>
                              )
                            })}
                          </select>

                          <p className="mt-1 text-[8px] text-muted-foreground sm:text-[10px]">
                            {selectedTrackDay
                              ? `Percorso del Giorno ${selectedTrackDay.day_number}: ${selectedTrackDay.start_city || '—'} - ${selectedTrackDay.end_city || '—'}`
                              : 'Visualizzazione completa del viaggio.'}
                          </p>
                        </div>

                        {editingTripId && tripDays.length > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleAssignTrackDays}
                            disabled={assigningTrackDays}
                            className="h-8 shrink-0 text-[9px] sm:text-[11px]"
                          >
                            {assigningTrackDays
                              ? 'Associazione…'
                              : 'Ricalcola giornate GPX'}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {stats && (
                    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                      {[
                        {
                          icon: Route,
                          label: 'Km totali',
                          value: stats.km,
                          unit: 'km',
                        },
                        {
                          icon: Gauge,
                          label: 'Velocità max',
                          value: stats.maxSpeed,
                          unit: 'km/h',
                        },
                        {
                          icon: Gauge,
                          label: 'Velocità media',
                          value: stats.averageSpeed,
                          unit: 'km/h',
                        },
                        {
                          icon: Clock3,
                          label: 'Tempo in movimento',
                          value: stats.movingTime,
                          unit: '',
                        },
                      ].map((item) => {
                        const Icon = item.icon

                        return (
                          <div
                            key={item.label}
                            className="min-w-0 rounded-xl border border-border bg-card p-2.5 shadow-sm sm:p-4"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground sm:size-10">
                                <Icon className="size-4 sm:size-5" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[7px] font-bold uppercase leading-tight tracking-wide text-muted-foreground sm:text-[10px]">
                                  {item.label}
                                </p>

                                <div className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1">
                                  <span className="break-all font-mono text-[15px] font-black leading-none text-foreground sm:text-xl">
                                    {item.value}
                                  </span>

                                  {item.unit && (
                                    <span className="text-[7px] font-medium text-muted-foreground sm:text-[10px]">
                                      {item.unit}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {trip?.stops && (
                    <div className="space-y-2.5 rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:space-y-3 sm:p-4">
                      <div className="flex items-center gap-2">
                        <Coffee className="size-4 text-primary" />

                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                            Soste oltre 30 minuti
                          </h4>

                          <p className="flex min-w-0 flex-wrap items-center gap-1 text-[9px] text-muted-foreground sm:text-[11px]">
                            {displayedStops.length === 0
                              ? 'Nessuna sosta lunga rilevata.'
                              : `${displayedStops.length} soste rilevate.`}
                          </p>
                        </div>
                      </div>

                      {displayedStops.length > 0 && (
                        <div className="space-y-2">
                          {displayedStops.map((stop, index) => {
                            const start = new Date(stop.startTime)
                            const end = new Date(stop.endTime)

                            const startTime = start.toLocaleTimeString('it-IT', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })

                            const endTime = end.toLocaleTimeString('it-IT', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })

                            const minutes = Math.round(stop.durationMinutes)
                            const hours = Math.floor(minutes / 60)
                            const remainingMinutes = minutes % 60

                            const duration =
                              hours > 0
                                ? `${hours}h ${remainingMinutes}m`
                                : `${remainingMinutes}m`

                            const mapsUrl =
                              `https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lon}`

                            return (
                              <div
                                key={`${stop.startTime}-${index}`}
                                className="rounded-lg border border-border/50 bg-secondary/10 p-2.5 text-[9px] sm:p-3 sm:text-xs"
                              >
                                <div className="flex min-w-0 items-start justify-between gap-2 sm:gap-3">
                                  <div>
                                    <p className="text-[10px] font-bold text-foreground sm:text-xs">
                                      Sosta {index + 1}
                                    </p>

                                    <p className="mt-1 text-[8px] text-muted-foreground sm:text-[11px]">
                                      {startTime} → {endTime} · {duration}
                                    </p>
                                  </div>

                                  <a
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="h-7 shrink-0 whitespace-nowrap rounded-md border border-border bg-background px-2 text-[8px] font-medium leading-7 hover:bg-secondary sm:h-auto sm:py-1 sm:text-[11px] sm:leading-normal"
                                  >
                                    Apri Maps
                                  </a>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="relative h-[300px] overflow-hidden rounded-xl border border-border bg-secondary/10 shadow-inner sm:h-[450px]">
                    {(hasValidPoints && trip?.points) || manualTripPlaces.length > 0 ? (
                      <TripMap
                        key={`${selectedTrackDayId}-${displayedTrackPoints.length}-${manualTripPlaces.length}`}
                        points={displayedTrackPoints}
                        manualPlaces={manualTripPlaces}
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center bg-card/20 py-8">
                        <MapIcon className="size-6 text-primary animate-pulse" />
                        <div className="space-y-1">
                          <p className="text-xs font-bold">Nessuna traccia GPX o punto manuale associato</p>
                          <p className="max-w-xs text-[11px] text-muted-foreground leading-normal">
                            Carica una traccia GPX oppure associa al viaggio dei luoghi registrati nell'Atlante.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 rounded-2xl border border-border bg-card/90 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.18)] sm:p-4">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <CloudUpload className="size-4 text-primary" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                        {trip ? 'Aggiorna / Sostituisci Traccia GPX' : 'Carica Traccia GPX'}
                      </h4>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      Puoi sovrascrivere o inserire la traccia del tuo Garmin/TomTom in qualsiasi momento. I chilometri totali verranno ricalcolati automaticamente.
                    </p>
                    <div className="bg-background p-2 rounded-lg border border-border/60">
                      <GpxUploader onFile={handleFile} loading={loading} error={error} />
                    </div>
                  </div>

                </div>
              )}

              {activeTab === 'notes' && (
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <FileText className="size-4 text-primary" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Diario di Bordo & Note di Viaggio</h4>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    Usa questo spazio per salvare qualsiasi ricordo o appunto: alberghi, ristoranti visitati, meteo riscontrato, passaggi stradali panoramici o dettagli sui tuoi compagni di strada.
                  </p>
                  <textarea
                    value={tripNotes}
                    onChange={(e) => setTripNotes(e.target.value)}
                    placeholder="Scrivi qui i dettagli del tuo viaggio..."
                    rows={8}
                    className="w-full rounded-xl border border-border bg-secondary/10 py-3 px-4 text-xs text-foreground focus:outline-none focus:border-primary font-medium leading-relaxed resize-none"
                  />
                </div>
              )}

            </div>

            <Button onClick={handleSave} disabled={saveState === 'saving'} size="lg" className="mb-2 h-10 w-full gap-1.5 rounded-lg px-3 text-[11px] font-bold shadow-md sm:mb-0 sm:h-auto sm:gap-2 sm:rounded-xl sm:py-5 sm:text-sm">
              {saveState === 'saving' && <Loader2 className="size-4 animate-spin" />}
              {saveState === 'saved' && <CheckCircle2 className="size-4" />}
              {saveState === 'idle' && <CloudUpload className="size-4" />}
              {saveState === 'saving'
                ? 'Salvataggio dati in corso…'
                : mode === 'edit_expenses'
                  ? 'Aggiorna Viaggio e Dati nel Cloud ☁️'
                  : 'Salva Tutto nel Cloud ☁️'}
            </Button>

          </div>
        )}
      </main>

      <style jsx global>{`
        html,
        body {
          max-width: 100%;
          overflow-x: hidden;
        }

        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }

        input,
        select,
        textarea,
        button {
          max-width: 100%;
        }

        input[type='date'],
        input[type='time'],
        input[type='datetime-local'] {
          display: block;
          width: 100%;
          min-width: 0;
          max-width: 100%;
          -webkit-appearance: none;
          appearance: none;
        }

        @media (max-width: 639px) {
          .mobile-compact-text {
            font-size: 0.75rem;
            line-height: 1.15rem;
          }
        }
      `}</style>
          </div>
      </div>
    </>
  )
}