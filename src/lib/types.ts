// Field names here are exact matches to Logistics-backend's Orgin.java (Jackson deserializes
// createOrgin's JSON payload by exact property name, case-sensitive, no naming-strategy
// override configured) — do not rename these to "nicer" camelCase without checking that class
// first; a mismatch here silently drops the field server-side (e.g. sending "customer" instead
// of "customer_id" leaves cust_id NULL and the insert fails the NOT NULL constraint).
//
// Several fields double-duty by request direction: on read (GET /getOrgin, /getDestination/{id})
// SELECT_ORGIN aliases customer/vehicle_type/shipment_route_from/shipment_route_to to the
// human-readable *name* (joined from generic_data/location), with the numeric id available
// separately as customer_id/vehicle_id/shipment_route_from_id/shipment_route_to_id. On write
// (POST /createOrgin), customer_id/shipment_route_from_id/shipment_route_to_id/vehicle_type are
// the ones actually read by the backend's INSERT — vehicle_type specifically holds the numeric
// id (as a string) on write, not a name, unlike its read-side meaning.
export interface Orgin {
  id?: number;
  customer?: string;        // read-only: customer display name
  customer_id?: string;     // write: customer's generic_data id (category='ORGIN')
  shipment_no?: string;
  shipment_route_from?: string;    // read-only: location display name
  shipment_route_from_id?: string; // write: location id
  shipment_route_to?: string;      // read-only: location display name
  shipment_route_to_id?: string;   // write: location id
  vehicle_type?: string;    // read: display name; write: generic_data id (category='VEHICLE_TYPE') as a string
  vehicle_id?: string;      // read-only: vehicle type's numeric id
  vehicle_no?: string;
  // Optional transporter tracking URL — only http/https is saved (backend normalizes
  // "www.x.com" to "https://www.x.com" and rejects anything else).
  tracking_link?: string;
  lr_no?: string;
  lr_date?: string;
  transporter_name?: string;        // denormalized snapshot; prefer transporter_master_name for display
  transporter_master_id?: number;   // write: the transporter's id in Transporter Master
  transporter_master_name?: string; // read-only: live name, joined from Transporter Master by id
  transit_days?: string;
  fast_mode?: 'Y' | 'N';
  isfastflag?: boolean;
  // Read-only, server-derived — 'Y' whenever this shipment has any Cabin scan at all (see
  // OrginServiceImpl.deriveOdcFlag). Not a form field; the frontend never sets this directly.
  odc?: 'Y' | 'N';
  // Write-only — every NEW Cabin scan being added in this request (create: all of them; edit:
  // any additional ones beyond what's already saved). Never populated on read — fetch existing
  // scans separately via getOdcLotsByShipmentNo.
  odc_lots?: OdcLot[];
  // Write-only — Asset Mapping. asset_mappings: NEW asset scans in this request; removed_asset_ids:
  // already-saved asset ids the user removed in Edit (applied by the backend on save). Never
  // populated on read — fetch saved assets via getAssetMappingsByShipmentNo.
  asset_mappings?: AssetMapping[];
  removed_asset_ids?: number[];
  fast_mode_applicable_or_not?: 'Y' | 'N';
  delay_applicable_or_not?: 'Y' | 'N';
  vehicle_reported_on?: string;
  /** Receiving: when the vehicle was unloaded at the destination. */
  unloaded_on?: string;
  flag?: 'O' | 'D';         // 'O' = Origin (outbound from this location), 'D' = Destination (inbound)
  org_status?: 'O' | 'C' | 'S'; // Open -> Work-in-progress (Save) -> Submitted (locked)
  curr_status?: string;     // computed display status: NEW/TRANSIT/RECEIVED/WORK IN-PROGRESS/OVER DUE
  // Read-only, computed server-side (ShipmentTimeline): 'Y' when the ETA date (LR date + transit
  // days) passed without the vehicle reporting, or it reported after the ETA date. Stays 'Y' after
  // a late arrival, unlike the OVER DUE status.
  overdue?: 'Y' | 'N';
  // Capital "By" is not a typo — Jackson derives the JSON key from the Java getter
  // (getCreated_By/getUpdated_By) by stripping "get" and lowercasing only the first
  // character, so the wire property really is "created_By"/"updated_By".
  created_By?: string;
  updated_By?: string;
  createdDate?: string;
  deleteFlag?: boolean;
}

export interface GenericData {
  id?: number;
  data?: string;
  category?: string;
}

export interface Location {
  id?: number;
  name?: string;
}

export interface OrginImage {
  id?: number;
  name?: string;
  type?: string;
  category?: string;
  file_name?: string;
  s3_url?: string; // pre-signed by the backend before it reaches the client
  odc_lot_id?: number; // which Inward ODC lot scan this document belongs to, if any
}

// One Inward ODC lot scan (orgin_odc_lot) — a shipment can have any number, and the same "Cabin"
// (lot) value can repeat (e.g. L4 scanned twice); the Shipment view groups scans by cabin.
// hasOdc is per-entry — there's no more shipment-wide Inward ODC toggle, each cabin scan
// independently decides whether it needs an ODC document.
export interface OdcLot {
  id?: number;
  orginId?: number;
  lot?: string;
  scanCode?: string;
  hasOdc?: 'Y' | 'N';
  createdBy?: number;
  createdDate?: string;
}

// One scanned asset mapped to a shipment (orgin_asset) — Matches Logistics-backend's
// AssetMapping.java (camelCase both ways). scanCode is the raw barcode/QR text; see
// lib/assetScan.ts for how structured codes are broken out into readable values.
export interface AssetMapping {
  id?: number;
  orginId?: number;
  scanCode?: string;
  createdBy?: number;
  createdDate?: string;
}

// Matches Logistics-backend's FilterData.java exactly (same case-sensitive-JSON caveat as
// Orgin above). loc_id is a string (parsed server-side with Integer.parseInt) — pass '' for "no
// fixed location" on the plain list endpoint (falls back to no location filter), but note
// /shipmentGraphInfo and /dashorgininfo need the literal string '-1' instead — see the comment
// in dashboard/page.tsx.
// Matches Logistics-backend's TransporterMaster.java exactly (BeanPropertyRowMapper maps
// snake_case DB/query columns to these camelCase getters automatically; Jackson serializes
// by getter name as-is, so the wire shape is already camelCase — no case-sensitivity gotcha
// here like Orgin above).
export interface Transporter {
  id?: number;
  name?: string;
  email?: string;
  mobile?: string;
  contactPerson?: string;
  createdBy?: number;
  createdDate?: string;
  modifiedBy?: number;
  modifiedDate?: string;
  status?: number;
  /** List/read only — count of active shipments whose transporter_name matches this row's
   *  name (case-insensitively). Never sent on create/update. */
  shipmentCount?: number;
  /** Write-only — set once the "this will rename N shipments" warning has already been shown
   *  and confirmed. See TransporterMasterServiceImpl.update() on the backend. */
  confirmed?: boolean;
}

// Matches Logistics-backend's BillingDetails.java exactly (camelCase both ways, same as
// Transporter above — no case-sensitivity gotcha here, unlike Orgin). One row per shipment;
// totalBillingAmount/customerTotalAmount/shipmentNo are read-only, computed/joined server-side.
export interface BillingDetails {
  id?: number;
  transporterRemarks?: string; // optional, Transporter Billing section (max 1000)
  customerRemarks?: string;    // optional, Customer Billing section (max 1000)
  orginId?: number;
  shipmentNo?: string;
  grnNumber?: string;
  podStatus?: 'Y' | 'N' | '';
  invoiceNumber?: string;
  invoiceDate?: string;
  baseFare?: number | string;
  haltingCharges?: number | string;
  totalBillingAmount?: number;
  customerInvoiceNo?: string;
  customerInvoiceDate?: string;
  customerBaseFare?: number | string;
  customerHaltingCharges?: number | string;
  customerTotalAmount?: number;
  status?: 'DRAFT' | 'FINAL';
  createdBy?: number;
  createdDate?: string;
  modifiedBy?: number;
  modifiedDate?: string;
}

// A row from /billingDetails/eligibleShipments — same shape as the fields SELECT_ORGIN
// happens to alias the same way (customer/vehicle_no/transporter_name/lr_date), reusing Orgin's
// field names rather than inventing a parallel set.
export interface EligibleShipment {
  id?: number;
  shipment_no?: string;
  customer?: string;
  vehicle_no?: string;
  transporter_name?: string;
  lr_date?: string;
}

// Matches Logistics-backend's ReportFilter.java (Reports menu). Every field optional.
export type ReportDateType = 'LR' | 'ETA' | 'ATA' | 'CREATED';
export interface ReportFilter {
  statuses?: string[];
  dateType?: ReportDateType;
  fromDate?: string; // yyyy-MM-dd
  toDate?: string;
  shipmentNos?: string[];
  transporters?: string[];
  odcType?: 'INWARD' | 'RECEIVING' | 'BOTH'; // ODC report only
}

// One asset from /reports/asset — current mapping(s) + full history (newest first).
export interface AssetMappingEntry {
  shipmentNo?: string;
  shipmentStatus?: string;
  routeFrom?: string;
  routeTo?: string;
  vehicleNo?: string;
  mappedDate?: string;
  unloadedOn?: string;
  mappedBy?: string;
  removedDate?: string | null;
  removedBy?: string | null;
}
export interface AssetReportItem {
  scanCode: string;
  status: 'NOT MAPPED' | 'IN TRANSIT' | 'AT DESTINATION';
  current: AssetMappingEntry[];
  history: AssetMappingEntry[];
}

export interface OrginFilter {
  fromDate?: string;
  toDate?: string;
  loc_id?: string;
  flag?: 'O' | 'D';
  status?: string[];
  received_fromDate?: string;
  received_toDate?: string;
  transName?: string[];
}
