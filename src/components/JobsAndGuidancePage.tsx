import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  Award,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Globe,
  IndianRupee,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Sparkles,
  Trash2
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { StoredJobItem } from './RecruiterHubPage';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface SavedJobRecord {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  location: string;
  officialApplyUrl?: string;
  source?: string;
  createdAt: string;
}

interface GroundingSource {
  title: string;
  uri: string;
}

interface JobsPageProps {
  mode: 'explore' | 'saved';
  initialSearchQuery?: string;
  onAnalyseJob: (job: StoredJobItem) => void;
  onSavedCountChange?: (count: number) => void;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const INDIA_DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 };

function JobMapCanvas({ job }: { job: StoredJobItem }) {
  const placesLib = useMapsLibrary('places');
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    job.coordinates || null
  );
  const [resolvedAddress, setResolvedAddress] = useState<string>(job.location);
  const [resolving, setResolving] = useState(false);
  const lastResolvedKeyRef = useRef<string>('');

  const lookupAddress = `${job.companyName}, ${job.location}`;
  const jobKey = `${job.id}::${lookupAddress}`;

  useEffect(() => {
    setInfoOpen(true);
    if (job.coordinates) {
      setCoords(job.coordinates);
      setResolvedAddress(job.location);
      return;
    }
    setCoords(null);
    setResolvedAddress(job.location);
    if (lastResolvedKeyRef.current === jobKey) return;
    lastResolvedKeyRef.current = jobKey;

    let cancelled = false;
    const resolveLocation = async () => {
      setResolving(true);
      try {
        // Tier 1: Server-side cached Geocoding proxy
        const geoRes = await fetch(
          `/api/maps/geocode?address=${encodeURIComponent(job.location)}`
        );
        if (geoRes.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return;
        }
        const geoData = (await geoRes.json()) as {
          lat?: number;
          lng?: number;
          formattedAddress?: string;
          fallbackToClientPlaces?: boolean;
          error?: { status?: string };
        };

        if (geoData?.error?.status === 'RESOURCE_EXHAUSTED') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return;
        }

        if (
          !cancelled &&
          typeof geoData.lat === 'number' &&
          typeof geoData.lng === 'number'
        ) {
          setCoords({ lat: geoData.lat, lng: geoData.lng });
          if (geoData.formattedAddress) setResolvedAddress(geoData.formattedAddress);
          return;
        }

        // Tier 2: Places API (New) Text Search directly in browser
        if (placesLib?.Place?.searchByText) {
          const searchResult = await placesLib.Place.searchByText({
            textQuery: `${job.companyName} ${job.location}`,
            fields: ['location', 'formattedAddress', 'displayName'],
            maxResultCount: 1
          });
          const firstPlace = searchResult.places?.[0];
          const fallbackResult =
            firstPlace?.location
              ? null
              : await placesLib.Place.searchByText({
                  textQuery: job.location,
                  fields: ['location', 'formattedAddress', 'displayName'],
                  maxResultCount: 1
                });
          const targetPlace = firstPlace?.location ? firstPlace : fallbackResult?.places?.[0];
          if (!cancelled && targetPlace?.location) {
            setCoords({
              lat: targetPlace.location.lat(),
              lng: targetPlace.location.lng()
            });
            if (targetPlace.formattedAddress) {
              setResolvedAddress(targetPlace.formattedAddress);
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|429|Quota/i.test(msg)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    };

    resolveLocation();
    return () => {
      cancelled = true;
    };
  }, [jobKey, job.coordinates, job.companyName, job.location, placesLib]);

  const activeCenter = coords || INDIA_DEFAULT_CENTER;
  const activeZoom = coords ? 12 : 5;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
          <MapPin className="w-3.5 h-3.5 text-[#8062D9]" />
          <span>{resolving ? `Locating ${job.location}...` : resolvedAddress}</span>
        </span>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${job.companyName} ${job.location}`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[#8062D9] dark:text-[#9A80EE] font-semibold hover:underline"
        >
          <Navigation className="w-3.5 h-3.5" />
          Open in Google Maps
        </a>
      </div>

      <div className="w-full h-[340px] rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
        <GoogleMap
          key={`${job.id}-${activeCenter.lat.toFixed(3)}-${activeCenter.lng.toFixed(3)}`}
          defaultCenter={activeCenter}
          defaultZoom={activeZoom}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="cooperative"
          className="w-full h-full"
        >
          {coords && (
            <>
              <AdvancedMarker
                ref={markerRef}
                position={coords}
                onClick={() => setInfoOpen(true)}
                title={`${job.title} — ${job.companyName}`}
              >
                <Pin background="#8062D9" glyphColor="#FAF8F2" borderColor="#0C1930" />
              </AdvancedMarker>
              {infoOpen && marker && (
                <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)}>
                  <div className="p-1 text-slate-900 max-w-[220px] space-y-1">
                    <div className="font-bold text-xs">{job.title}</div>
                    <div className="text-[11px] font-medium text-slate-700">{job.companyName}</div>
                    <div className="text-[11px] text-slate-500">{resolvedAddress}</div>
                  </div>
                </InfoWindow>
              )}
            </>
          )}
        </GoogleMap>
      </div>
    </div>
  );
}

const POPULAR_JOB_LOCATIONS = [
  'India',
  'Bengaluru',
  'Hyderabad',
  'Mumbai',
  'Pune',
  'Chennai',
  'Delhi NCR',
  'Gurugram',
  'Noida',
  'Kolkata',
  'Ahmedabad',
  'Kochi',
  'Jaipur',
  'Chandigarh',
  'Remote'
] as const;

export function ExploreJobsPage({
  mode,
  initialSearchQuery = '',
  onAnalyseJob,
  onSavedCountChange
}: JobsPageProps) {
  const { candidateProfile, user } = useAuth();
  const [jobs, setJobs] = useState<StoredJobItem[]>([]);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJobRecord[]>([]);
  const [selectedJob, setSelectedJob] = useState<StoredJobItem | null>(null);

  const defaultQuery =
    initialSearchQuery ||
    candidateProfile?.preferredRoles?.[0] ||
    (candidateProfile?.skills?.slice(0, 2).join(' ') || 'Data Analyst Software Engineer');
  const [searchQuery, setSearchQuery] = useState(defaultQuery);
  const initialCity = user?.city || candidateProfile?.city || 'India';
  const [locationQuery, setLocationQuery] = useState(initialCity);
  const [activeLocationLabel, setActiveLocationLabel] = useState(initialCity);
  const userEditedLocationRef = useRef(false);
  const [workFilter, setWorkFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);

  const fetchRealJobs = useCallback(
    async (opts?: { q?: string; loc?: string; work?: string; empType?: string }) => {
      setLoadingJobs(true);
      setError(null);
      const q = opts?.q ?? searchQuery;
      const loc = (opts?.loc ?? locationQuery).trim() || 'India';
      const work = opts?.work ?? workFilter;
      const empType = opts?.empType ?? typeFilter;
      setActiveLocationLabel(loc);
      try {
        const params = new URLSearchParams({
          q: q || 'Data Analyst Software Developer',
          location: loc,
          workMode: work,
          employmentType: empType
        });
        const res = await apiRequest<{
          jobs: StoredJobItem[];
          groundingSources?: GroundingSource[];
          warning?: string;
        }>(`/api/jobs/real-search?${params.toString()}`);
        const fetched = res.jobs || [];
        setJobs(fetched);
        setGroundingSources(res.groundingSources || []);
        if (fetched.length > 0) {
          setSelectedJob((prev) =>
            prev && fetched.some((j) => j.id === prev.id) ? prev : fetched[0]
          );
        } else {
          setSelectedJob(null);
        }
        if (res.warning) setError(res.warning);
      } catch (err) {
        setJobs([]);
        setSelectedJob(null);
        setError(err instanceof Error ? err.message : 'Unable to fetch live jobs right now.');
      } finally {
        setLoadingJobs(false);
      }
    },
    [searchQuery, locationQuery, workFilter, typeFilter]
  );

  const handleSelectLocation = (nextLocation: string) => {
    userEditedLocationRef.current = true;
    setLocationQuery(nextLocation);
    fetchRealJobs({ loc: nextLocation });
  };

  useEffect(() => {
    const profileCity = user?.city || candidateProfile?.city;
    if (profileCity && !userEditedLocationRef.current && locationQuery === 'India') {
      setLocationQuery(profileCity);
      setActiveLocationLabel(profileCity);
      if (mode === 'explore') {
        fetchRealJobs({ q: defaultQuery, loc: profileCity });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.city, candidateProfile?.city]);

  useEffect(() => {
    if (mode === 'explore') {
      fetchRealJobs({ q: defaultQuery, loc: locationQuery });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialSearchQuery]);

  useEffect(() => {
    apiRequest<{ savedJobs: SavedJobRecord[] }>('/api/saved-jobs')
      .then((res) => {
        const list = res.savedJobs || [];
        setSavedJobs(list);
        onSavedCountChange?.(list.length);
      })
      .catch(() => {});
  }, [onSavedCountChange]);

  const toggleSave = async (job: StoredJobItem) => {
    const existing = savedJobs.find((s) => s.jobId === job.id);
    if (existing) {
      await apiRequest(`/api/saved-jobs/${existing.id}`, { method: 'DELETE' });
      const next = savedJobs.filter((s) => s.id !== existing.id);
      setSavedJobs(next);
      onSavedCountChange?.(next.length);
    } else {
      const res = await apiRequest<{ savedJob: SavedJobRecord }>('/api/saved-jobs', {
        method: 'POST',
        body: JSON.stringify({
          jobId: job.id,
          jobTitle: job.title,
          companyName: job.companyName,
          location: job.location,
          officialApplyUrl: job.officialApplyUrl,
          source: job.source
        })
      });
      const next = [res.savedJob, ...savedJobs];
      setSavedJobs(next);
      onSavedCountChange?.(next.length);
    }
  };

  if (mode === 'saved') {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-[#C7A76C]">Bookmarked Real-World Roles</p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">Saved Jobs</h2>
        </div>
        {savedJobs.length === 0 ? (
          <div className="anvesha-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
            <Bookmark className="w-8 h-8 text-[#C7A76C] mx-auto mb-2" />
            No saved jobs yet. Bookmark opportunities in Explore Jobs to track them here.
          </div>
        ) : (
          <div className="space-y-3">
            {savedJobs.map((sav) => {
              const matchedJob = jobs.find((j) => j.id === sav.jobId);
              const portalUrl =
                sav.officialApplyUrl ||
                `https://www.naukri.com/${encodeURIComponent(
                  sav.jobTitle.toLowerCase().replace(/\s+/g, '-')
                )}-jobs`;
              return (
                <div
                  key={sav.id}
                  className="anvesha-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="font-bold">{sav.jobTitle}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {sav.companyName} · {sav.location}
                      {sav.source ? ` · ${sav.source}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C]"
                    >
                      Official Site
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {matchedJob && (
                      <button
                        type="button"
                        onClick={() => onAnalyseJob(matchedJob)}
                        className="px-3.5 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
                      >
                        Analyse Fit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/saved-jobs/${sav.id}`, { method: 'DELETE' });
                        const next = savedJobs.filter((x) => x.id !== sav.id);
                        setSavedJobs(next);
                        onSavedCountChange?.(next.length);
                      }}
                      className="p-2 rounded-xl border border-[var(--border-hairline)] text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const handleSelectJob = (job: StoredJobItem) => {
    setSelectedJob(job);
    if (window.innerWidth < 1024) {
      window.setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#C7A76C]">
          Live Grounded Discovery · Naukri · LinkedIn · Indeed · Company Portals · Google Maps
        </p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5">Explore Live Real-World Jobs</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Every listing comes from live web search grounding or verified recruiter postings on ANVESHA. Select any job to inspect its office location on Google Maps and open the official application site.
        </p>
      </div>

      {/* Live Search Controls */}
      <div className="anvesha-card rounded-2xl p-4 space-y-3 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchRealJobs();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
        >
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Role, skills, or company (e.g. Data Analyst, React)"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#C7A76C]"
            />
          </div>

          <div className="relative">
            <MapPin className="w-4 h-4 text-[#8062D9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Select city or location"
              value={
                POPULAR_JOB_LOCATIONS.some(
                  (loc) => loc.toLowerCase() === locationQuery.trim().toLowerCase()
                )
                  ? POPULAR_JOB_LOCATIONS.find(
                      (loc) => loc.toLowerCase() === locationQuery.trim().toLowerCase()
                    )
                  : '__custom__'
              }
              onChange={(e) => {
                if (e.target.value !== '__custom__') {
                  handleSelectLocation(e.target.value);
                }
              }}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#C7A76C] font-medium"
            >
              {POPULAR_JOB_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'India' ? 'All India' : loc}
                </option>
              ))}
              {!POPULAR_JOB_LOCATIONS.some(
                (loc) => loc.toLowerCase() === locationQuery.trim().toLowerCase()
              ) && <option value="__custom__">{locationQuery || 'Custom City'}</option>}
            </select>
          </div>

          <div className="relative">
            <Navigation className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => {
                userEditedLocationRef.current = true;
                setLocationQuery(e.target.value);
              }}
              placeholder="Or type any city (e.g. Kochi)"
              className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#C7A76C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={workFilter}
              onChange={(e) => {
                const next = e.target.value;
                setWorkFilter(next);
                fetchRealJobs({ work: next });
              }}
              className="px-2.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            >
              <option value="All">All Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => {
                const next = e.target.value;
                setTypeFilter(next);
                fetchRealJobs({ empType: next });
              }}
              className="px-2.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            >
              <option value="All">All Types</option>
              <option value="Full-time">Full-time</option>
              <option value="Internship">Internship</option>
              <option value="Part-time">Part-time</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loadingJobs}
            className="btn-sweep inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
            {loadingJobs ? 'Searching...' : 'Search Live Jobs'}
          </button>
        </form>

        {/* Quick Location Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border-hairline)]">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] mr-1 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-[#C7A76C]" />
            Select Place:
          </span>
          {POPULAR_JOB_LOCATIONS.map((hub) => {
            const isActive = activeLocationLabel.trim().toLowerCase() === hub.toLowerCase();
            return (
              <button
                key={hub}
                type="button"
                disabled={loadingJobs}
                onClick={() => handleSelectLocation(hub)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#8062D9] bg-[#8062D9] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[#C7A76C] hover:text-[var(--text-primary)]'
                }`}
              >
                {hub === 'India' ? 'All India' : hub}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span>
          Showing <strong className="text-[var(--text-primary)] font-mono-tabular">{jobs.length}</strong> live jobs for{' '}
          <strong className="text-[#8062D9]">
            {activeLocationLabel.toLowerCase() === 'india' ? 'All India' : activeLocationLabel}
          </strong>
        </span>
        {loadingJobs && (
          <span className="inline-flex items-center gap-1.5 text-[#8062D9] font-medium">
            <RefreshCw className="w-3 h-3 animate-spin" />
            Fetching openings in {activeLocationLabel}...
          </span>
        )}
      </div>

      {/* Split Layout: Job Cards + Interactive Google Maps Job Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3.5">
          {loadingJobs && jobs.length === 0 ? (
            <div className="anvesha-card rounded-2xl p-8 text-center text-xs text-[var(--text-secondary)]">
              Searching live real-world listings in {activeLocationLabel}...
            </div>
          ) : jobs.length === 0 ? (
            <div className="anvesha-card rounded-2xl p-8 text-center text-xs text-[var(--text-secondary)] space-y-2">
              <p>
                No live openings returned right now specifically in <strong>{activeLocationLabel}</strong> for "{searchQuery}".
              </p>
              <p>Try clearing role keywords, picking a nearby metro above, or switching to Remote.</p>
            </div>
          ) : (
            jobs.map((job) => {
              const isSaved = savedJobs.some((s) => s.jobId === job.id);
              const isSelected = selectedJob?.id === job.id;
              return (
                <div
                  key={job.id}
                  onClick={() => handleSelectJob(job)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleSelectJob(job);
                  }}
                  className={`anvesha-card rounded-2xl p-5 space-y-3 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#8062D9] ring-2 ring-[#8062D9]/25'
                      : 'hover:border-[#C7A76C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-medium text-[#8062D9] dark:text-[#9A80EE] truncate">
                        {job.source} · {job.lastVerifiedDate}
                      </p>
                      <h3 className="text-base font-bold leading-snug">{job.title}</h3>
                      <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#C7A76C] shrink-0" />
                        <span className="truncate">
                          {job.companyName} · {job.location}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSave(job);
                      }}
                      aria-label="Save job"
                      className={`p-2 rounded-xl border shrink-0 cursor-pointer ${
                        isSaved
                          ? 'border-[#C7A76C] bg-[#C7A76C]/15 text-[#C7A76C]'
                          : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                    <span>{job.workMode}</span>
                    <span>·</span>
                    <span>{job.employmentType}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">Min Exp: {job.experienceRequired} yrs</span>
                  </div>

                  {job.salaryRange && (
                    <div className="text-xs font-semibold text-[#C7A76C] font-mono-tabular">
                      {job.salaryRange}
                    </div>
                  )}

                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    <strong>Skills:</strong> {job.requiredSkills.slice(0, 5).join(', ') || 'See JD'}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Selected Job Explorer + Google Maps + Official Apply */}
        <div ref={detailRef} className="lg:col-span-7 lg:sticky lg:top-20">
          {selectedJob ? (
            <div className="anvesha-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#8062D9]">
                    {selectedJob.source} · Verified {selectedJob.lastVerifiedDate}
                  </div>
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-[#C7A76C] shrink-0" />
                    {selectedJob.title}
                  </h3>
                  <p className="text-sm font-medium text-[var(--text-secondary)]">
                    {selectedJob.companyName} · {selectedJob.location} · {selectedJob.workMode} ·{' '}
                    {selectedJob.employmentType}
                  </p>
                  {selectedJob.salaryRange && (
                    <p className="text-xs font-semibold text-[#C7A76C] font-mono-tabular">
                      Compensation: {selectedJob.salaryRange}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAnalyseJob(selectedJob)}
                    className="btn-sweep px-4 py-2.5 rounded-xl bg-[#8062D9] text-white text-xs font-semibold hover:bg-[#7152CE] cursor-pointer"
                  >
                    Analyse My Fit
                  </button>
                  <a
                    href={
                      selectedJob.officialApplyUrl ||
                      `https://www.naukri.com/${encodeURIComponent(
                        `${selectedJob.title} ${selectedJob.companyName}`.toLowerCase().replace(/\s+/g, '-')
                      )}-jobs`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold hover:opacity-95"
                  >
                    Apply on Official Site
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Portal Shortcuts */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">Explore Official Portals:</span>
                <a
                  href={`https://www.naukri.com/${encodeURIComponent(
                    selectedJob.title.toLowerCase().replace(/\s+/g, '-')
                  )}-jobs-in-${encodeURIComponent(
                    selectedJob.location.split(',')[0].trim().toLowerCase().replace(/\s+/g, '-')
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:border-[#C7A76C] font-medium"
                >
                  Naukri Search
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(
                    `${selectedJob.title} ${selectedJob.companyName}`
                  )}&location=${encodeURIComponent(selectedJob.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:border-[#C7A76C] font-medium"
                >
                  LinkedIn Jobs
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={`https://in.indeed.com/jobs?q=${encodeURIComponent(
                    `${selectedJob.title} ${selectedJob.companyName}`
                  )}&l=${encodeURIComponent(selectedJob.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:border-[#C7A76C] font-medium"
                >
                  Indeed India
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Interactive Google Map Explorer */}
              {MAPS_API_KEY ? (
                <APIProvider apiKey={MAPS_API_KEY} libraries={['marker', 'places']}>
                  <JobMapCanvas job={selectedJob} />
                </APIProvider>
              ) : (
                <div className="rounded-xl border border-[var(--border-hairline)] p-4 text-xs text-[var(--text-secondary)]">
                  Set VITE_GOOGLE_MAPS_API_KEY to preview this job location on an interactive Google Map.
                </div>
              )}

              {/* Structured Role Overview & Skills */}
              <div className="space-y-3 text-xs">
                <div>
                  <h4 className="font-bold text-sm mb-1">Role Description & Requirements</h4>
                  <p className="text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                    {selectedJob.rawText}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3.5">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">Required Skills</div>
                    <div className="text-[var(--text-secondary)]">
                      {selectedJob.requiredSkills.join(', ') || 'Refer to full description'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3.5">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">Preferred Skills</div>
                    <div className="text-[var(--text-secondary)]">
                      {selectedJob.preferredSkills.join(', ') || 'Nice-to-have skills open'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Grounding Attribution Sources */}
              {(selectedJob.groundingSources?.length || groundingSources.length) > 0 && (
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5 text-xs">
                  <div className="font-semibold flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Globe className="w-3.5 h-3.5 text-[#8062D9]" />
                    Google Search Grounded Sources
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(selectedJob.groundingSources?.length
                      ? selectedJob.groundingSources
                      : groundingSources
                    )
                      .slice(0, 6)
                      .map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] hover:border-[#8062D9] max-w-[240px]"
                        >
                          <span className="truncate">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="anvesha-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
              <MapPin className="w-8 h-8 text-[#C7A76C] mx-auto mb-2" />
              Select any real-world job listing on the left to explore its location on Google Maps and open official portal links.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface CareerGuidanceProps {
  mode: 'guidance' | 'roadmap';
  latestReport: StoredAnalysisReport | null;
  onNavigate: (view: string) => void;
  onSearchJobsForRole?: (roleQuery: string) => void;
  onOpenZiva: () => void;
}

interface GuidanceResponse {
  marketSummary: string;
  recommendedRoles: Array<{
    role: string;
    matchScore: number;
    coreSkills: string[];
    missingSkills: string[];
    salaryRangeInr: string;
    topHiringHubs: string[];
    hiringCompanies: string[];
    whyFit: string;
    searchQuery: string;
  }>;
  certifications: Array<{
    name: string;
    provider: string;
    relevance: string;
    url: string;
  }>;
  groundingSources: GroundingSource[];
}

interface RoadmapModule {
  skill: string;
  priority: 'High' | 'Medium' | 'Low';
  level: string;
  weekSpan?: string;
  estimatedHours?: number;
  objective: string;
  projectIdea: string;
  recommendedResource?: string;
  resourceUrl?: string;
}

export function CareerGuidancePage({
  mode,
  latestReport,
  onNavigate,
  onSearchJobsForRole,
  onOpenZiva
}: CareerGuidanceProps) {
  const { candidateProfile, user } = useAuth();

  // Persistent checklist progress
  const [completedModules, setCompletedModules] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('anvesha_roadmap_done');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('anvesha_roadmap_done', JSON.stringify(completedModules));
    } catch {
      // Ignore storage error
    }
  }, [completedModules]);

  // Career Guidance Live State
  const [guidance, setGuidance] = useState<GuidanceResponse | null>(null);
  const [loadingGuidance, setLoadingGuidance] = useState(false);
  const [guidanceError, setGuidanceError] = useState<string | null>(null);

  const loadGuidance = useCallback(async () => {
    setLoadingGuidance(true);
    setGuidanceError(null);
    try {
      const res = await apiRequest<GuidanceResponse>('/api/ai/career-guidance', {
        method: 'POST',
        body: JSON.stringify({
          skills: candidateProfile?.skills || ['Python', 'SQL', 'Problem Solving'],
          experienceYears: candidateProfile?.experienceYears || 0,
          city: user?.city || candidateProfile?.city || 'India',
          education: candidateProfile?.degree || candidateProfile?.highestEducation || 'Graduate',
          careerGoals: candidateProfile?.careerGoals || ''
        })
      });
      setGuidance(res);
    } catch (err) {
      setGuidanceError(err instanceof Error ? err.message : 'Unable to fetch live guidance.');
    } finally {
      setLoadingGuidance(false);
    }
  }, [candidateProfile, user?.city]);

  useEffect(() => {
    if (mode === 'guidance' && !guidance && !loadingGuidance) {
      loadGuidance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Skill Gap Roadmap Interactive State
  const defaultRoleTarget =
    latestReport?.jobTitle || candidateProfile?.preferredRoles?.[0] || 'Data Analyst';
  const [targetRole, setTargetRole] = useState(defaultRoleTarget);
  const [timeframeWeeks, setTimeframeWeeks] = useState<number>(8);
  const [learningStyle, setLearningStyle] = useState(
    'Hands-on Projects & Official Documentation'
  );
  const [priorityFilter, setPriorityFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [customRoadmap, setCustomRoadmap] = useState<{
    summary: string;
    modules: RoadmapModule[];
    groundingSources: GroundingSource[];
  } | null>(null);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);

  const generateRoadmap = async () => {
    setGeneratingRoadmap(true);
    setRoadmapError(null);
    try {
      const missing =
        latestReport?.missingRequiredSkills?.length
          ? latestReport.missingRequiredSkills
          : candidateProfile?.skillsToImprove || [];
      const res = await apiRequest<{
        summary: string;
        modules: RoadmapModule[];
        groundingSources: GroundingSource[];
      }>('/api/ai/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          targetRole,
          timeframeWeeks,
          learningStyle,
          currentSkills: candidateProfile?.skills || [],
          missingSkills: missing
        })
      });
      setCustomRoadmap(res);
    } catch (err) {
      setRoadmapError(err instanceof Error ? err.message : 'Roadmap generation failed.');
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const fallbackModules: RoadmapModule[] = [
    {
      skill: 'SQL & Relational Querying',
      priority: 'High',
      level: 'Foundation → Intermediate',
      weekSpan: 'Weeks 1–2',
      estimatedHours: 14,
      objective: 'Write joins, CTEs, window functions, and analytical queries cleanly.',
      projectIdea: 'Build an Indian Retail Sales Analytics database with 8 KPI SQL reports.',
      recommendedResource: 'PostgreSQL Official Tutorial',
      resourceUrl: 'https://www.postgresql.org/docs/current/tutorial.html'
    },
    {
      skill: 'Python Data Cleaning (Pandas)',
      priority: 'High',
      level: 'Intermediate',
      weekSpan: 'Weeks 3–4',
      estimatedHours: 16,
      objective: 'Automate CSV/Excel transformations, clean missing values, and compute KPIs.',
      projectIdea: 'Write an automated Python pipeline for monthly variance preparation.',
      recommendedResource: 'Kaggle Learn — Pandas',
      resourceUrl: 'https://www.kaggle.com/learn/pandas'
    },
    {
      skill: 'Power BI / BI Dashboard Storytelling',
      priority: 'Medium',
      level: 'Intermediate',
      weekSpan: 'Weeks 5–6',
      estimatedHours: 14,
      objective: 'Design star-schema models, DAX measures, and clear visual narratives.',
      projectIdea: 'Create a State-wise Skill Demand & Hiring Trends interactive dashboard.',
      recommendedResource: 'Microsoft Learn — Power BI',
      resourceUrl: 'https://learn.microsoft.com/en-us/training/powerplatform/power-bi'
    },
    {
      skill: 'Interview Communication & Portfolio Defense',
      priority: 'Medium',
      level: 'Applied Practice',
      weekSpan: 'Weeks 7–8',
      estimatedHours: 8,
      objective: 'Present measurable project metrics concisely using the STAR method.',
      projectIdea: 'Publish clean GitHub READMEs and run an interactive ZIVA screening call.',
      recommendedResource: 'ANVESHA ZIVA Interview Practice',
      resourceUrl: 'https://grow.google/certificates/'
    }
  ];

  const baseModules: RoadmapModule[] =
    customRoadmap?.modules?.length
      ? customRoadmap.modules
      : latestReport?.learningRoadmap?.length
      ? latestReport.learningRoadmap.map((m, idx) => ({
          ...m,
          weekSpan: `Module ${idx + 1}`,
          estimatedHours: 10
        }))
      : fallbackModules;

  const visibleModules = useMemo(
    () =>
      priorityFilter === 'All'
        ? baseModules
        : baseModules.filter((m) => m.priority === priorityFilter),
    [baseModules, priorityFilter]
  );

  const completedCount = baseModules.filter((m) => Boolean(completedModules[m.skill])).length;
  const progressPct =
    baseModules.length > 0 ? Math.round((completedCount / baseModules.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8062D9]">
            {mode === 'roadmap'
              ? 'Personalised Upskilling & Project Planner'
              : 'Live India Market & Career Intelligence'}
          </p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">
            {mode === 'roadmap' ? 'Skill Gap Roadmap' : 'Real-World Career Guidance'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {mode === 'roadmap'
              ? 'Customise your target role, study horizon, and learning style—track module completion and jump straight to verified resources.'
              : 'Grounded in real Indian hiring hubs, INR compensation bands, active companies, and verified certifications.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {mode === 'guidance' && (
            <button
              type="button"
              onClick={loadGuidance}
              disabled={loadingGuidance}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-[#C7A76C] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingGuidance ? 'animate-spin' : ''}`} />
              {loadingGuidance ? 'Researching...' : 'Refresh Market Insights'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenZiva}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Ask ZIVA
          </button>
        </div>
      </div>

      {/* Live Career Guidance Section */}
      {mode === 'guidance' && (
        <div className="space-y-6">
          {guidanceError && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
              {guidanceError}
            </div>
          )}

          {loadingGuidance && !guidance ? (
            <div className="anvesha-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
              Researching real-world roles, INR salary bands, and hiring hubs across India...
            </div>
          ) : (
            guidance && (
              <>
                <div className="anvesha-card ai-glow-surface rounded-2xl p-5 space-y-2">
                  <div className="text-xs font-semibold text-[#8062D9]">
                    Live India Hiring Market Overview
                  </div>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                    {guidance.marketSummary}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {guidance.recommendedRoles.map((item) => (
                    <div key={item.role} className="anvesha-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Compass className="w-5 h-5 text-[#C7A76C]" />
                          <span className="font-mono-tabular text-xs font-bold text-[#8062D9]">
                            {item.matchScore}% Profile Alignment
                          </span>
                        </div>
                        <h3 className="text-lg font-bold">{item.role}</h3>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {item.whyFit}
                        </p>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-[#C7A76C] font-mono-tabular">
                            <IndianRupee className="w-3.5 h-3.5" />
                            <span>{item.salaryRangeInr}</span>
                          </div>
                          <div>
                            <strong>Top Hubs:</strong> {item.topHiringHubs.join(', ') || 'Pan-India / Remote'}
                          </div>
                          <div>
                            <strong>Actively Hiring:</strong> {item.hiringCompanies.join(', ')}
                          </div>
                          <div>
                            <strong>Core Stack:</strong> {item.coreSkills.join(' · ')}
                          </div>
                          {item.missingSkills.length > 0 && (
                            <div className="text-red-600 dark:text-red-400">
                              <strong>Focus Gaps:</strong> {item.missingSkills.join(', ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            if (onSearchJobsForRole) {
                              onSearchJobsForRole(item.searchQuery || item.role);
                            } else {
                              onNavigate('explore-jobs');
                            }
                          }}
                          className="text-xs font-semibold text-[#8062D9] hover:underline cursor-pointer"
                        >
                          Explore Live Jobs →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetRole(item.role);
                            onNavigate('skill-roadmap');
                          }}
                          className="text-xs font-semibold text-[#C7A76C] hover:underline cursor-pointer"
                        >
                          Build Roadmap
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {guidance.certifications.length > 0 && (
                  <div className="anvesha-card rounded-2xl p-6 space-y-4">
                    <h3 className="text-base font-bold flex items-center gap-2">
                      <Award className="w-4 h-4 text-[#C7A76C]" />
                      Verified High-Value Certifications
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      {guidance.certifications.map((cert) => (
                        <a
                          key={cert.name}
                          href={cert.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5 hover:border-[#C7A76C] transition-colors block"
                        >
                          <div className="text-[#8062D9] font-semibold flex items-center justify-between gap-2">
                            <span>{cert.provider}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </div>
                          <div className="font-bold text-sm text-[var(--text-primary)]">{cert.name}</div>
                          <p className="text-[var(--text-secondary)]">{cert.relevance}</p>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {guidance.groundingSources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Globe className="w-3.5 h-3.5 text-[#8062D9]" />
                    <span className="font-medium">Market Sources:</span>
                    {guidance.groundingSources.slice(0, 5).map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-[var(--text-primary)]"
                      >
                        {src.title}
                      </a>
                    ))}
                  </div>
                )}
              </>
            )
          )}
        </div>
      )}

      {/* Interactive Roadmap Generator Controls */}
      <div className="anvesha-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 text-xs">
            <div>
              <label className="block font-semibold mb-1">Target Role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Data Analyst, React Developer"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#8062D9]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Study Horizon</label>
              <select
                value={timeframeWeeks}
                onChange={(e) => setTimeframeWeeks(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
              >
                <option value={4}>4 Weeks (Fast-Track Sprint)</option>
                <option value={8}>8 Weeks (Balanced Depth)</option>
                <option value={12}>12 Weeks (Complete Mastery)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Learning Style</label>
              <select
                value={learningStyle}
                onChange={(e) => setLearningStyle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
              >
                <option>Hands-on Projects & Official Documentation</option>
                <option>Structured Courses & Certifications</option>
                <option>Interview Prep & Portfolio Defense</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={generateRoadmap}
            disabled={generatingRoadmap}
            className="btn-sweep inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            {generatingRoadmap ? 'Generating Plan...' : 'Generate AI Personalised Roadmap'}
          </button>
        </div>

        {roadmapError && (
          <div className="rounded-xl border border-red-400/50 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
            {roadmapError}
          </div>
        )}

        {customRoadmap?.summary && (
          <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-xl p-3">
            {customRoadmap.summary}
          </p>
        )}

        {/* Completion Progress Bar + Priority Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#8062D9]" />
                Roadmap Progress ({completedCount}/{baseModules.length} modules completed)
              </span>
              <span className="font-mono-tabular text-[#8062D9]">{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full bg-[#8062D9] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            {(['All', 'High', 'Medium', 'Low'] as const).map((prio) => (
              <button
                key={prio}
                type="button"
                onClick={() => setPriorityFilter(prio)}
                className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  priorityFilter === prio
                    ? 'border-[#8062D9] bg-[#8062D9]/15 text-[#8062D9]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {prio}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Actionable Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleModules.map((mod) => {
          const done = Boolean(completedModules[mod.skill]);
          return (
            <div
              key={mod.skill}
              className={`anvesha-card rounded-2xl p-5 space-y-3 ${
                done ? 'border-emerald-500/45' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#8062D9]">
                    {mod.priority} Priority · {mod.level}
                    {mod.weekSpan ? ` · ${mod.weekSpan}` : ''}
                  </span>
                  <h4 className="text-base font-bold mt-0.5">{mod.skill}</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCompletedModules((prev) => ({
                      ...prev,
                      [mod.skill]: !prev[mod.skill]
                    }))
                  }
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
                    done ? 'bg-emerald-600 text-white' : 'border border-[var(--border-hairline)]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {done ? 'Completed' : 'Mark Done'}
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                <strong>Objective:</strong> {mod.objective}
              </p>
              <p className="text-xs text-[#C7A76C] font-medium">
                <strong>Practical Project:</strong> {mod.projectIdea}
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                {mod.estimatedHours ? (
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] font-mono-tabular">
                    <Clock className="w-3.5 h-3.5" />
                    Est. {mod.estimatedHours} hrs
                  </span>
                ) : (
                  <span />
                )}
                {mod.resourceUrl && (
                  <a
                    href={mod.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#8062D9] hover:underline"
                  >
                    {mod.recommendedResource || 'Open Learning Resource'}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Platform Highlights */}
      <div className="anvesha-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold">ANVESHA Platform Capabilities</h3>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="text-xs font-semibold text-[#8062D9] hover:underline cursor-pointer"
          >
            About ANVESHA →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            {
              title: '4-Stage Skill Intelligence',
              desc: 'Extracts JD rules & verifies resume evidence before scoring alignment.',
              action: 'skill-analysis'
            },
            {
              title: 'Live Jobs + Google Maps',
              desc: 'Real Naukri, LinkedIn & company portal jobs with interactive office pins.',
              action: 'explore-jobs'
            },
            {
              title: 'ZIVA Multilingual Mentor',
              desc: 'Career & AI screening call coaching in English, Hindi, and Hinglish.',
              action: 'ziva'
            },
            {
              title: 'Audit PDFs & Benchmark',
              desc: 'Sequential candidate reports and 5-profile output validation suite.',
              action: 'reports'
            }
          ].map((feat) => (
            <button
              key={feat.title}
              type="button"
              onClick={() => (feat.action === 'ziva' ? onOpenZiva() : onNavigate(feat.action))}
              className="text-left rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1 hover:border-[#C7A76C] transition-colors cursor-pointer"
            >
              <div className="font-bold text-[var(--text-primary)]">{feat.title}</div>
              <p className="text-[var(--text-secondary)] leading-relaxed">{feat.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
