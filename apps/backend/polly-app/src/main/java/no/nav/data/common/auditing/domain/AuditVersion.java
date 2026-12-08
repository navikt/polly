package no.nav.data.common.auditing.domain;

import com.fasterxml.jackson.databind.JsonNode;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.auditing.event.EventResponse;
import no.nav.data.common.utils.JsonUtils;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.Codelist;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.behandling.domain.Behandling;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Spliterator;
import java.util.Spliterators;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Data
@Builder
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
@NoArgsConstructor
@AllArgsConstructor
@Entity
@FieldNameConstants
@Table(name = "AUDIT_VERSION")
public class AuditVersion {

    @Id
    @Column(name = "AUDIT_ID")
    @EqualsAndHashCode.Include
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @Enumerated(EnumType.STRING)
    @Column(name = "ACTION", nullable = false, updatable = false)
    private Action action;

    @Column(name = "TABLE_NAME", nullable = false, updatable = false)
    private String table;

    @Column(name = "TABLE_ID", nullable = false, updatable = false)
    private String tableId;

    @Column(name = "TIME", nullable = false, updatable = false)
    @Builder.Default
    private LocalDateTime time = LocalDateTime.now();

    @Column(name = "USER_ID", nullable = false, updatable = false)
    private String user;

    @Type(value = JsonBinaryType.class)
    @Column(name = "DATA", nullable = false, updatable = false)
    private String data;

    // TODO: Snu avhengigheten innover (ikke triviell). Flytt all forretningslogikk i domeneklassen ut til tjenestelaget.
    public EventResponse convertToEventResponse() {
        return EventResponse.builder()
                .id(id.toString())
                .name(findName())
                .action(action)
                .table(table)
                .tableId(tableId)
                .time(time)
                .build();
    }

    private String findName() {
        JsonNode json = JsonUtils.toJsonNode(data);
        if (table.equals(tableName(Policy.class))) {
            List<String> purposes = getPurposes(json, "purposes");
            return String.join(", ", purposes) + " - " + json.get("informationTypeName").textValue();
        } else if (table.equals(tableName(Behandling.class))) {
            List<String> behandlingsaktivitet = getPurposes(json, "behandlingsaktivitet");
            return String.join(", ", behandlingsaktivitet) + " - " + findName(json);
        }
        return findName(json);
    }

    private String findName(JsonNode json) {
        // Databehandler og Utlevering bruker norske feltnavn ("navn"), øvrige entiteter "name"
        var data = json.get("data");
        if (json.has("name")) {
            return json.get("name").textValue();
        } else if (json.has("navn")) {
            return json.get("navn").textValue();
        } else if (data != null && data.has("name")) {
            return data.get("name").textValue();
        } else if (data != null && data.has("navn")) {
            return data.get("navn").textValue();
        }
        return "";
    }

    private List<String> getPurposes(JsonNode json, String purposesKey) {
        var purposesNewFormat = Optional.ofNullable(json.get("data").get(purposesKey))
                .map(JsonNode::elements).stream()
                .flatMap(e -> StreamSupport.stream(Spliterators.spliteratorUnknownSize(e, Spliterator.ORDERED), false))
                .map(JsonNode::textValue)
                .collect(Collectors.toList());
        // object.purposeCode old format
        var purposes = purposesNewFormat.isEmpty() ? Optional.ofNullable(json.get("purposeCode")).map(JsonNode::textValue).map(List::of).orElse(List.of()) : purposesNewFormat;
        return purposes.stream()
                .map(purpose -> {
                    Codelist codelist = CodelistStaticService.getCodelist(ListName.PURPOSE, purpose);
                    return codelist == null ? purpose : codelist.getShortName();
                })
                .collect(Collectors.toList());
    }

    public static String tableName(Class<? extends Auditable> aClass) {
        return aClass.getAnnotation(Table.class).name();
    }

}
