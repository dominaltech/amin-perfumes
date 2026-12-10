-- ============================================================
-- AMIN PERFUMES — SUPABASE MIGRATION 002 (SERVICE ROLE GRANTS)
-- Run ONLY this file in Supabase Dashboard -> SQL Editor -> New Query
-- (Required when Supabase PostgREST returns "permission denied for table ...")
-- ============================================================

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

-- Grant full access on all existing tables, sequences, and functions to service_role
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO postgres, service_role;

-- Ensure future tables/sequences/functions created by postgres also grant to service_role
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL ON FUNCTIONS TO service_role;

-- Explicit RPC execute grants for server API routes
GRANT EXECUTE ON FUNCTION adjust_stock_tx(TEXT, INTEGER, "StockReason", TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION create_online_order_tx(TEXT, TEXT, JSONB, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, "PaymentStatus", TEXT, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION create_offline_bill_tx(TEXT, TEXT, TEXT, TEXT, JSONB, INTEGER, "OfflinePaymentMode", INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION update_order_status_tx(TEXT, "OrderStatus", TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION cancel_bill_tx(TEXT, TEXT) TO service_role;

-- Reload PostgREST schema & role privilege cache
NOTIFY pgrst, 'reload schema';

