export default function DashboardSkeleton({ withHeader = true }) {
  return (
    <div className="mt-6 space-y-6" aria-busy="true" aria-label="Loading dashboard">
      {withHeader ? (
        <div className="space-y-3">
          <div className="skeleton h-2.5 w-36" />
          <div className="skeleton h-11 w-[74%] max-w-md rounded-xl" />
          <div className="skeleton h-3 w-[58%] max-w-sm" />
        </div>
      ) : null}

      <div className="skeleton h-[72px] rounded-2xl" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="skeleton h-[188px] rounded-2xl" />
        ))}
      </div>

      <div className="skeleton mt-8 h-6 w-52" />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className="skeleton h-[470px] rounded-2xl xl:col-span-8" />
        <div className="skeleton h-[470px] rounded-2xl xl:col-span-4" />
      </div>

      <div className="skeleton mt-6 h-6 w-56" />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className="skeleton h-[420px] rounded-2xl xl:col-span-7" />
        <div className="skeleton h-[420px] rounded-2xl xl:col-span-5" />
      </div>
    </div>
  )
}
